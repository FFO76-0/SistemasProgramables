# ===========================================================================
# Proyecto: OmniDock - Alcancía Inteligente
# Archivo:  config.example.py
# Objetivo: Plantilla de credenciales ignorada por Git.
# Equipo:   Israel Domínguez Zendejas (23240380),
#           Jesús Fernández Olmos (23240357),
#           Emilio Uriel Rocha Manzano (23240356)
# Materia:  Sistemas Programables - ISC TecNM León
# Semestre: ago-dic-2026
# ===========================================================================

# Lista de redes en orden de prioridad (primero escuela, luego casa):
REDES = [
    {
        "ssid": "NOMBRE_RED_ESCUELA",
        "pass": "CONTRASENA_RED_ESCUELA",
        "broker": "192.168.200.X",
    },
    {
        "ssid": "NOMBRE_RED_CASA",
        "pass": "CONTRASENA_RED_CASA",
        "broker": "192.168.1.X",
    },
]

WIFI_SSID = REDES[0]["ssid"]
WIFI_PASS = REDES[0]["pass"]
MQTT_BROKER = REDES[0]["broker"]

# Usuario y contraseña del broker Mosquitto (ver servidor/mosquitto/LEEME.md).
# Déjalos en None mientras el broker no pida contraseña.
MQTT_USER = None
MQTT_PASS = None

# Los LED blancos (GPIO 23) de esta alcancía prenden con el pin en 0 (sus patas negativas van
# al GPIO). Si los conectas con un transistor NPN, cambia a False.
LUZ_ENCENDIDA_EN_BAJO = True

# Ranura de billetes (receptor con 10 kohm): reposo ~0.8 V, con billete ~2.6 V.
# Al arrancar mide el reposo y pone el umbral este margen arriba (~1.6 V).
MARGEN_IR_BILLETE_V = 0.50
