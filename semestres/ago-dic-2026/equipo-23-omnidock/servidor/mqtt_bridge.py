# ===========================================================================
# Proyecto: OmniDock - Alcancía Inteligente
# Archivo:  mqtt_bridge.py
# Objetivo: Puente entre broker Mosquitto, modelo OpenCV y Firebase,
#           respetando la estructura de colecciones exigida en el Sprint 3.
# Equipo:   Israel Domínguez Zendejas (23240380),
#           Jesús Fernández Olmos (23240357),
#           Emilio Uriel Rocha Manzano (23240356)
# Materia:  Sistemas Programables - ISC TecNM León
# Semestre: ago-dic-2026
# ===========================================================================

import base64
import json
import os
import time
import threading
from datetime import datetime
import urllib.request
import cv2
import numpy as np
import paho.mqtt.client as mqtt
import firebase_admin
from firebase_admin import credentials, db
from ia.clasificador import (
    cargar_red, clasificar_billete_ia, decodificar_imagen,
    capturar_frame_rapido, obtener_flujo
)

# ================= CONFIGURACIÓN =================
BROKER = "127.0.0.1"
PORT = 1883
# Usuario y contraseña del broker: se leen de variables de entorno para no
# escribirlos en el código (ver servidor/mosquitto/LEEME.md).
MQTT_USER = os.environ.get("OMNIDOCK_MQTT_USER")
MQTT_PASS = os.environ.get("OMNIDOCK_MQTT_PASS")
IP_ESP32_CAM = os.environ.get("OMNIDOCK_IP_CAM", "192.168.200.207")  # Definir con OMNIDOCK_IP_CAM según la red
FIREBASE_DB_URL = "https://omnidock-eq23-default-rtdb.firebaseio.com"

TOPIC_SUB = "omnidock/#"
TOPIC_CMD_MOTOR = "omnidock/actuador/motor/cmd"
TOPIC_CMD_AUDIO = "omnidock/actuador/audio/cmd"
TOPIC_ESTADO_SALDO = "omnidock/servidor/saldo"

PISTAS_BILLETES = {20: 13, 50: 9, 100: 10, 200: 11, 500: 12}
# Rutas fijas junto a este archivo: funciona igual si lo arrancas desde otra carpeta
CARPETA = os.path.dirname(os.path.abspath(__file__))
ARCHIVO_RESPALDO_LOCAL = os.path.join(CARPETA, "estado_boveda.json")
ARCHIVO_CREDENCIALES = os.path.join(CARPETA, "credenciales_firebase.json")

# Con /stream activo en segundo plano la foto se toma al instante (0.15 s)
# en cuanto la ESP32 principal publica billete_in.
ESPERA_FOTO_MQTT_S = 0.15
MAX_FOTOS_BILLETE = 3      # fotos por billete, avanzando entre una y otra
MAX_AVANCES_BILLETE = 6    # si el billete no llega a la cámara, se avanza hasta 6 veces
CONFIANZA_DIRECTA = 0.93   # con esto basta una sola foto
_billete_lock = threading.Lock()
_billete_pendiente = {"activo": False, "timer": None}
# El saldo se modifica desde el hilo de MQTT y desde el de la cámara: un solo candado
_estado_lock = threading.RLock()

estado_boveda = {
    "saldo_total": 0,
    "monedas": {"1": 0, "2": 0, "5": 0, "10": 0},
    "billetes": {"20": 0, "50": 0, "100": 0, "200": 0, "500": 0},
    "puerta_abierta": False,
    "firebase_sync": False,
    "historial": []
}

def cargar_estado_previo():
    global estado_boveda
    if os.path.exists(ARCHIVO_RESPALDO_LOCAL):
        try:
            with open(ARCHIVO_RESPALDO_LOCAL, "r", encoding="utf-8") as f:
                estado_boveda.update(json.load(f))
            print(f"[RESPALDO] Saldo recuperado: ${estado_boveda['saldo_total']} MXN")
        except Exception:
            pass

# ================= INTEGRACIÓN FIREBASE =================
try:
    if os.environ.get("OMNIDOCK_SIN_FIREBASE") == "1":
        raise RuntimeError("desactivado con OMNIDOCK_SIN_FIREBASE=1 (modo prueba, el saldo queda en estado_boveda.json)")
    print("[SERVIDOR] Inicializando Firebase Admin SDK...")
    # Inicializa con el archivo descargado
    cred = credentials.Certificate(ARCHIVO_CREDENCIALES)
    firebase_admin.initialize_app(cred, {
        'databaseURL': FIREBASE_DB_URL
    })
    FIREBASE_ACTIVO = True
    print("[SERVIDOR] Firebase inicializado correctamente.")
except Exception as e:
    print(f"[ERROR] No se pudo inicializar Firebase: {e}")
    FIREBASE_ACTIVO = False


def sincronizar_firebase(evento=None, datos_evento=None, tipo="lectura"):
    """
    Guarda estado local y sube los datos a Firebase estructurados por:
    /lecturas/{timestamp}, /eventos_ia/{timestamp} y /estado_actual/
    """
    try:
        # se escribe a un archivo temporal y luego se reemplaza: si se va la luz a media
        # escritura no se pierde el saldo
        temporal = ARCHIVO_RESPALDO_LOCAL + ".tmp"
        with open(temporal, "w", encoding="utf-8") as f:
            json.dump(estado_boveda, f, ensure_ascii=False, indent=2)
        os.replace(temporal, ARCHIVO_RESPALDO_LOCAL)
    except Exception as e:
        print(f"[RESPALDO] No se pudo guardar el saldo local: {e}")

    if not FIREBASE_ACTIVO:
        estado_boveda["firebase_sync"] = False
        return

    ts = str(int(time.time() * 1000))
    exito_sync = True

    try:
        # 1. Actualizar nodo principal: /estado_actual/
        ref_estado = db.reference('omnidock/estado_actual')
        ref_estado.set(estado_boveda)

        # 2. Registrar evento histórico en su colección respectiva
        if evento and datos_evento:
            if tipo == "lectura":
                ref_evento = db.reference(f'omnidock/lecturas/{ts}')
                ref_evento.set(datos_evento)
            elif tipo == "evento_ia":
                ref_evento = db.reference(f'omnidock/eventos_ia/{ts}')
                ref_evento.set(datos_evento)
    except Exception as e:
        print(f"[ERROR FIREBASE] Falla al sincronizar: {e}")
        exito_sync = False

    estado_boveda["firebase_sync"] = exito_sync

# ================= LÓGICA PRINCIPAL =================
def capturar_frame_http():
    return capturar_frame_rapido(IP_ESP32_CAM)

def iniciar_espera_billete(client):
    """Marca que hay un billete esperando foto y arranca el respaldo HTTP."""
    with _billete_lock:
        if _billete_pendiente["activo"]:
            return  # ya hay un billete en proceso; se ignora el aviso repetido
        _billete_pendiente["activo"] = True
        timer = threading.Timer(ESPERA_FOTO_MQTT_S, respaldo_foto_http, args=(client,))
        timer.daemon = True
        _billete_pendiente["timer"] = timer
        timer.start()

def tomar_billete_pendiente():
    """Devuelve True solo la primera vez por billete (MQTT o respaldo HTTP)."""
    with _billete_lock:
        if not _billete_pendiente["activo"]:
            return False
        _billete_pendiente["activo"] = False
        if _billete_pendiente["timer"]:
            _billete_pendiente["timer"].cancel()
            _billete_pendiente["timer"] = None
        return True

def clasificar_y_responder(client, frame):
    if frame is None:
        # sin foto no se puede validar: se devuelve el billete al usuario
        registrar_evento("Sin foto de la cámara — billete devuelto", 0, "alerta")
        client.publish(TOPIC_CMD_MOTOR, "REJECT")
        publicar_saldo(client)
        return
    fotos = []
    denominacion, confianza = clasificar_billete_ia(frame, fotos)
    # si duda, el billete avanza un poco, se toma otra foto y se combinan
    def utiles():
        return sum(1 for e in fotos if e[0] is not None)  # fotos en las que sí se ve el billete

    while (utiles() < MAX_FOTOS_BILLETE and len(fotos) < MAX_AVANCES_BILLETE and cargar_red() is not None
           and (denominacion is None or confianza < CONFIANZA_DIRECTA)):
        client.publish(TOPIC_CMD_MOTOR, "STEP")
        time.sleep(0.8)
        otra = capturar_frame_http()
        if otra is None:
            break
        denominacion, confianza = clasificar_billete_ia(otra, fotos)
    procesar_resultado_billete(client, denominacion, confianza)

def respaldo_foto_http(client):
    if tomar_billete_pendiente():
        print("[BILLETE] La cámara no mandó foto por MQTT; se pide por HTTP.")
        clasificar_y_responder(client, capturar_frame_http())

def registrar_evento(descripcion, monto=0, categoria="info"):
    hora = datetime.now().strftime("%H:%M:%S")
    estado_boveda["historial"].insert(0, {
        "hora": hora,
        "evento": descripcion,
        "monto": monto,
        "categoria": categoria
    })
    estado_boveda["historial"] = estado_boveda["historial"][:20]

def publicar_saldo(client):
    client.publish(TOPIC_ESTADO_SALDO, json.dumps(estado_boveda), retain=True)

def procesar_resultado_billete(client, denominacion, confianza):
    with _estado_lock:
        _procesar_resultado_billete(client, denominacion, confianza)

def _procesar_resultado_billete(client, denominacion, confianza):
    ts_iso = datetime.now().isoformat()
    if denominacion in [20, 50, 100, 200, 500]:
        estado_boveda["billetes"][str(denominacion)] += 1
        estado_boveda["saldo_total"] += denominacion
        registrar_evento(f"Billete validado por IA (${denominacion} MXN)", denominacion, "billete")
        
        datos_ia = {
            "deteccion": f"billete_{denominacion}_mxn",
            "accion": "PULL_MOTOR_Y_AUDIO",
            "confianza": confianza,
            "timestamp": ts_iso
        }
        sincronizar_firebase("Validacion IA", datos_ia, "evento_ia")

        client.publish(TOPIC_CMD_MOTOR, "PULL")
        pista = PISTAS_BILLETES.get(denominacion, 5)
        client.publish(TOPIC_CMD_AUDIO, json.dumps({"pista": pista}))
    else:
        registrar_evento("Billete no reconocido — Expulsado", 0, "alerta")
        datos_ia = {
            "deteccion": "rechazado",
            "accion": "REJECT_MOTOR",
            "confianza": confianza,
            "timestamp": ts_iso
        }
        sincronizar_firebase("Rechazo IA", datos_ia, "evento_ia")
        client.publish(TOPIC_CMD_MOTOR, "REJECT")
        
    publicar_saldo(client)

# ================= MQTT CALLBACKS =================
def on_connect(client, userdata, flags, rc):
    if rc == 0:
        print(f"[SERVIDOR] Conectado a Mosquitto ({BROKER}:{PORT}).")
        client.subscribe(TOPIC_SUB)
        with _estado_lock:
            sincronizar_firebase()
            publicar_saldo(client)
    else:
        print(f"[SERVIDOR] Mosquitto rechazó la conexión (código {rc}). Revisa usuario y contraseña.")

def on_disconnect(client, userdata, rc):
    if rc != 0:
        print("[SERVIDOR] Se perdió la conexión con Mosquitto; se reintenta sola...")

def on_message(client, userdata, msg):
    # un mensaje mal formado no debe tumbar el servidor
    try:
        with _estado_lock:
            _on_message(client, userdata, msg)
    except Exception as e:
        print(f"[SERVIDOR] Mensaje ignorado en {msg.topic}: {e!r}")

def _on_message(client, userdata, msg):
    topico = msg.topic
    texto = msg.payload.decode("utf-8", errors="ignore")
    ts_iso = datetime.now().isoformat()

    if topico == "omnidock/sensor/moneda":
        datos = json.loads(texto)
        valor = int(datos.get("valor", 0))
        if str(valor) in estado_boveda["monedas"]:
            estado_boveda["monedas"][str(valor)] += 1
            estado_boveda["saldo_total"] += valor
            registrar_evento(f"Moneda ingresada (${valor} MXN)", valor, "moneda")
            sincronizar_firebase("Ingreso Moneda", {"sensor": "rampa_monedas", "valor": valor, "timestamp": ts_iso}, "lectura")
            publicar_saldo(client)

    elif topico == "omnidock/sensor/billete_in":
        # solo se espera la foto; se clasifica cuando llegue (una vez por billete)
        iniciar_espera_billete(client)

    elif topico == "omnidock/cam/frame":
        if not tomar_billete_pendiente():
            print("[BILLETE] Foto sin billete pendiente: se ignora (ya se procesó).")
            return
        datos = json.loads(texto)
        frame = None
        img_b64 = datos.get("imagen", "")
        if img_b64:
            frame = decodificar_imagen(base64.b64decode(img_b64), datos.get("formato"),
                                       datos.get("ancho"), datos.get("alto"))
        # en otro hilo: tomar más fotos tarda y no debe frenar los demás mensajes
        threading.Thread(target=clasificar_y_responder, args=(client, frame), daemon=True).start()

    elif topico == "omnidock/sensor/huella":
        datos = json.loads(texto)
        if datos.get("evento") == "registro":
            exito = datos.get("exito", False)
            id_h = datos.get("id", 1)
            msg_ev = f"Huella ID #{id_h} registrada" if exito else "Fallo al registrar"
            registrar_evento(msg_ev, 0, "biometria")
        else:
            if datos.get("acceso"):
                registrar_evento(f"Acceso biométrico (ID #{datos.get('id')})", 0, "biometria")
                estado_boveda["puerta_abierta"] = True
                sincronizar_firebase("Acceso Huella", {"sensor": "as608", "estado": "acceso_concedido", "id": datos.get('id')}, "lectura")
            else:
                registrar_evento("Huella rechazada", 0, "alerta")
                sincronizar_firebase("Rechazo Huella", {"sensor": "as608", "estado": "acceso_denegado"}, "lectura")
        publicar_saldo(client)

    elif topico == "omnidock/sensor/puerta":
        datos = json.loads(texto)
        abierta = bool(datos.get("abierta", False))
        estado_boveda["puerta_abierta"] = abierta
        if datos.get("alerta"):
            registrar_evento("¡ALERTA! Puerta forzada", 0, "alerta")
        
        sincronizar_firebase("Estado Puerta", {"sensor": "mc38", "abierta": abierta}, "lectura")
        publicar_saldo(client)

if __name__ == "__main__":
    if "OMNIDOCK_IP_CAM" in os.environ:
        print(f"[CAM] Usando IP de la cámara: {IP_ESP32_CAM} (OMNIDOCK_IP_CAM)")
    else:
        print(f"[CAM] AVISO: OMNIDOCK_IP_CAM no está definida; usando IP por defecto: {IP_ESP32_CAM}")
        print('      En PowerShell: $env:OMNIDOCK_IP_CAM = "IP_DE_TU_CAMARA"')
    obtener_flujo(IP_ESP32_CAM)
    cargar_estado_previo()
    # paho-mqtt 2.x pide la versión de callbacks; con 1.6 no existe
    try:
        cliente_mqtt = mqtt.Client(mqtt.CallbackAPIVersion.VERSION1, client_id="OmniDock_Backend_Server")
    except AttributeError:
        cliente_mqtt = mqtt.Client(client_id="OmniDock_Backend_Server")
    cliente_mqtt.on_connect = on_connect
    cliente_mqtt.on_disconnect = on_disconnect
    cliente_mqtt.on_message = on_message
    cliente_mqtt.reconnect_delay_set(min_delay=1, max_delay=10)
    if MQTT_USER:
        cliente_mqtt.username_pw_set(MQTT_USER, MQTT_PASS)
    while True:  # si Mosquitto todavía no arranca, se espera en vez de cerrarse
        try:
            cliente_mqtt.connect(BROKER, PORT, 60)
            break
        except OSError as e:
            print(f"[SERVIDOR] No se alcanza Mosquitto en {BROKER}:{PORT} ({e}). Reintento en 3 s...")
            time.sleep(3)
    cliente_mqtt.loop_forever(retry_first_connection=True)