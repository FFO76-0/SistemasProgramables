<!--
  Reporte final de OmniDock. Llenen las partes marcadas con ✍️ (roles detallados,
  conclusiones individuales, enlace del video, fotos y resultado del entrenamiento),
  borren las marcas y expórtenlo a docs/reporte_final.pdf (en VS Code: extensión
  "Markdown PDF", o abrirlo en el navegador e imprimir como PDF).
-->

<div align="center">

# OmniDock
## Alcancía inteligente con clasificador de monedas, validación de billetes por visión artificial y seguridad biométrica

**Reporte Final — Integración Total**

Tecnológico Nacional de México, campus León  
Ingeniería en Sistemas Computacionales  
**Materia:** Sistemas Programables · **Semestre:** ago-dic-2026  
**Docente:** Mtra. Tapia

| Integrante | Matrícula |
|---|---|
| Israel Domínguez Zendejas | 23240380 |
| Jesús Fernández Olmos | 23240357 |
| Emilio Uriel Rocha Manzano | 23240356 |

**Equipo 23** · Repositorio: `semestres/ago-dic-2026/equipo-23-omnidock`

León, Guanajuato · 30 de noviembre de 2026

</div>

---

## Índice
1. [Objetivo general](#1-objetivo-general)
2. [Materiales y equipos](#2-materiales-y-equipos)
3. [Marco teórico](#3-marco-teórico)
4. [Diagrama del sistema](#4-diagrama-del-sistema)
5. [Roles del equipo](#5-roles-del-equipo)
6. [Desarrollo](#6-desarrollo)
7. [Resultados](#7-resultados)
8. [Conclusiones](#8-conclusiones)
9. [Referencias](#9-referencias)

---

## 1. Objetivo general

Diseñar y construir una alcancía inteligente para **personas con discapacidad visual, adultos mayores y pequeños comerciantes** que reciba monedas y billetes mexicanos, los identifique sin intervención del usuario, **anuncie en voz alta** cada ingreso, lleve el saldo en la nube y resguarde el dinero tras una puerta que **solo se abre con la huella del dueño**, integrando sensores, actuadores, una cámara con inteligencia artificial, MQTT, Firebase y un dashboard web.

**Objetivos específicos**
- Clasificar monedas de $1, $2, $5 y $10 con un riel de ventanas y 4 barreras infrarrojas.
- Detectar billetes en la ranura, fotografiarlos con la ESP32-S3 CAM y reconocer $20, $50, $100, $200 y $500 con una red neuronal; devolver lo que no reconozca.
- Anunciar cada evento con audio (DFPlayer Mini) y permitir el retiro solo con huella (AS608 + servo).
- Sincronizar el saldo y el historial con Firebase y mostrarlos en tiempo real en un dashboard con alertas.

---

## 2. Materiales y equipos

Lo que quedó en el prototipo final:

| # | Componente | Función | Cant. | Costo MXN |
|---|---|---|---|---|
| 1 | ESP32 DevKit V1 (30 pines) | Control de sensores y actuadores, MicroPython | 1 | $130 |
| 2 | Freenove ESP32-S3 WROOM CAM (GC0308) | Foto del billete por Wi-Fi (HTTP `/capture`) | 1 | $330 |
| 3 | Barrera IR de 5 mm (LED IR negro + fototransistor transparente) | 4 en el riel de monedas y 1 en la ranura | 5 pares | $75 |
| 4 | Lector de huella óptico AS608 | Componente estrella: autenticación biométrica | 1 | $290 |
| 5 | Reed switch MC-38 | Puerta abierta / forzada | 1 | $50 |
| 6 | Servomotor MG90S | Seguro de la puerta | 1 | $68 |
| 7 | Motorreductor TT 1:48 + llanta | Jala o devuelve el billete | 1 | $70 |
| 8 | Puente H L298N | Control del motor | 1 | $82 |
| 9 | DFPlayer Mini + microSD 8 GB | Audios MP3 | 1 | $148 |
| 10 | Bocina 8 Ω, 3 W | Salida de audio | 1 | $45 |
| 11 | Cargador 5 V / 3 A con clema | Alimenta toda la alcancía | 1 | $140 |
| 12 | Protoboards de 830 puntos | Montaje dentro del zócalo | 2 | $150 |
| 13 | Cables Dupont | Conexiones | 1 paquete | $55 |
| 14 | Filamento PLA negro 1 kg | Carcasa impresa en 3D (8 piezas) | 1 rollo | $280 |
| 15 | Tornillería M3 (30 × 10 mm + 1 × 50 mm) | Ensamble de la carcasa | 1 juego | $45 |
| | **Total** | | | **$1,958** |

Además: 3 LED blancos, resistencias (100 Ω, 220 Ω, 1 kΩ, 10 kΩ, 100 kΩ) y capacitores (1000 µF, 100 µF, 100 nF).

**Equipos y software:** laptop con Python 3.10+ y Mosquitto, Thonny (MicroPython v1.29), multímetro, impresora 3D (boquilla 0.4 mm), cautín; Firebase Realtime Database; OpenCV, NumPy, paho-mqtt y firebase-admin.

---

## 3. Marco teórico

### 3.1 MQTT
MQTT es un protocolo de mensajería **publicación/suscripción** para dispositivos con pocos recursos. Los clientes no se comunican directamente: publican mensajes en **tópicos** (`omnidock/sensor/moneda`) y un **broker** los entrega a quien esté suscrito. Es ligero (encabezado de 2 bytes), funciona sobre TCP y admite niveles de calidad de servicio. En OmniDock el broker es **Eclipse Mosquitto** en la laptop del equipo (puerto 1883 para las placas y el servidor, 8884 por WebSockets para el navegador), con usuario y contraseña para que nadie en la red pueda publicar `OPEN` en el seguro.

### 3.2 Inteligencia artificial: visión y transferencia de aprendizaje
Una **red neuronal convolucional** aprende filtros que detectan bordes, texturas y formas en una imagen. Entrenar una desde cero requiere miles de fotos; la **transferencia de aprendizaje** reutiliza una red ya entrenada como extractor de características y solo entrena una capa final pequeña con pocos datos propios. OmniDock usa el codificador de **BankNote-Net** (Microsoft), entrenado con billetes de 17 monedas del mundo para apoyar a personas con discapacidad visual, ejecutado con el módulo `dnn` de **OpenCV**, y una red pequeña en **NumPy** entrenada con fotos de la propia cámara. La red incluye una clase **"nada"** y medidas de **lejanía** y **ventaja** para rechazar lo que no conoce en lugar de adivinar.

### 3.3 Firebase Realtime Database
Base de datos **NoSQL** en la nube de Google que guarda la información como un árbol JSON y sincroniza los cambios en tiempo real. Se organiza por nodos (colecciones) y se protege con reglas de seguridad. El servidor escribe con el **SDK de administrador** usando una cuenta de servicio; las reglas cierran el acceso a cualquier otro cliente.

### 3.4 Arquitectura HAL (Hardware Abstraction Layer)
La **capa de abstracción de hardware** separa la lógica del programa de los detalles eléctricos de cada componente. En `firmware/hal/dispositivos.py` cada dispositivo es una clase con métodos de alto nivel (`RampaBarreras.leer_moneda()`, `ServoSeguro.abrir()`, `LectorHuellaAS608.verificar_dedo()`), y `main.py` solo usa esas clases. Así, cambiar un pin, invertir un sensor o reemplazar un módulo no obliga a reescribir la lógica, y cada componente se puede probar por separado (`firmware/pruebas/`).

### 3.5 Barreras infrarrojas
Un LED infrarrojo ilumina a un **fototransistor** colocado enfrente. Con luz, el fototransistor conduce y lleva el GPIO a casi 0 V; si un objeto corta el haz, la resistencia de pull-up sube el voltaje a casi 3.3 V. El valor de esa resistencia define la sensibilidad: con un pull-up grande el receptor se satura y no nota objetos que dejan pasar algo de luz, como el papel de un billete.

---

## 4. Diagrama del sistema

### 4.1 Conexiones finales
![Diagrama de conexiones](../hardware/esquematico.png)

### 4.2 Ubicación de los componentes y recorrido de los cables
![Armado dentro de la carcasa](../media/armado_3D_carcasa.png)

### 4.3 Arquitectura de datos (dispositivo → IA → nube)

```text
 ESP32 principal ──MQTT──▶ Mosquitto (laptop) ◀──MQTT── Servidor Python (mqtt_bridge.py)
  sensores y actuadores        1883 / 8884 WS              │  IA: BankNote-Net + red propia
        ▲                           │                      │  Firebase Admin SDK
        │                           ▼                      ▼
        └──── comandos ◀──── Dashboard web          Firebase RTDB (lecturas, eventos_ia,
              (motor, puerta,   (MQTT por WebSockets)       estado_actual)
               audio, luz)
 ESP32-S3 CAM ──HTTP /capture──▶ Servidor Python (foto del billete, 160 × 120)
```

### 4.4 Tabla HAL

| # | Componente | Tipo | Pin ESP32 | Nivel / circuito | Tópico publicación | Tópico suscripción | Formato |
|---|---|---|---|---|---|---|---|
| 1 | Barrera 0 (antes de la ventana de $1) | Sensor | GPIO 13 | 3.3 V, LED 100 Ω, receptor 100 kΩ | `omnidock/sensor/moneda` | — | `{"valor": 1\|2\|5\|10}` |
| 2 | Barrera 1 (entre $1 y $2) | Sensor | GPIO 14 | igual | `omnidock/sensor/moneda` | — | igual |
| 3 | Barrera 2 (entre $2 y $5) | Sensor | GPIO 26 | igual | `omnidock/sensor/moneda` | — | igual |
| 4 | Barrera 3 (entre $5 y $10) | Sensor | GPIO 33 | igual | `omnidock/sensor/moneda` | — | igual |
| 5 | Barrera de la ranura de billetes | Sensor | GPIO 32 (ADC) | LED 100 Ω, receptor 10 kΩ, 100 nF | `omnidock/sensor/billete_in` | — | `{"detectado": 1}` |
| 6 | Lector de huella AS608 | Sensor | GPIO 4 / 5 (UART2) | 3.3 V | `omnidock/sensor/huella` | `omnidock/actuador/huella/cmd` | `{"id": n, "acceso": true}` |
| 7 | Reed switch MC-38 | Sensor | GPIO 15 | pull-up interno | `omnidock/sensor/puerta` | — | `{"abierta": bool}` |
| 8 | Servo MG90S | Actuador | GPIO 2 | PWM 50 Hz, 5 V | — | `omnidock/actuador/puerta/cmd` | `OPEN` / `CLOSE` |
| 9 | Motor TT + L298N | Actuador | GPIO 18, 19, 21 | Digital, motor a 5 V | — | `omnidock/actuador/motor/cmd` | `PULL` / `REJECT` / `STEP` / `HOLD` / `STOP` |
| 10 | DFPlayer Mini | Actuador | GPIO 27 / 25 (UART1) | 5 V, 1 kΩ en RX | — | `omnidock/actuador/audio/cmd` | `{"pista": n}` |
| 11 | 3 LED blancos | Actuador | GPIO 23 | 220 Ω, prenden con 0 | — | `omnidock/actuador/luz/cmd` | `ON` / `OFF` |
| 12 | ESP32-S3 CAM | Cámara | Wi-Fi | HTTP `/capture` | `omnidock/cam/frame` (respaldo) | — | Imagen 160 × 120 |

---

## 5. Roles del equipo

| Integrante | Rol general |
|---|---|
| Israel Domínguez Zendejas (23240380) | Firmware ESP32 y MQTT |
| Jesús Fernández Olmos (23240357) | Backend Python e IA |
| Emilio Uriel Rocha Manzano (23240356) | Diseño de hardware e interfaz |

### Rol detallado de cada integrante
- **Israel Domínguez Zendejas:** ✍️ *"Yo me encargué de…"* (qué hizo específicamente).
- **Jesús Fernández Olmos:** ✍️ *"Yo me encargué de…"*
- **Emilio Uriel Rocha Manzano:** ✍️ *"Yo me encargué de…"*

---

## 6. Desarrollo

### 6.1 Flujo de funcionamiento
1. **Moneda:** rueda por el riel inclinado 7°. Cada ventana mide lo justo para una denominación: la moneda cae por la primera ventana en la que cabe. Las 4 barreras están entre las ventanas, así que el valor es **la última barrera que cruzó antes de caer**. La ESP32 publica `omnidock/sensor/moneda` y toca el audio.
2. **Billete:** la barrera de la ranura lo detecta, el motor lo jala bajo la cámara y se prenden los LED blancos. La ESP32 publica `billete_in`; el servidor pide la foto a la cámara por HTTP y la IA decide. Si duda, manda `STEP` (el billete avanza 1–2 cm) y toma otra foto, hasta 3. Si lo reconoce publica `PULL` (se guarda) y el audio de la denominación; si no, `REJECT` (se devuelve).
3. **Retiro:** la huella registrada en el AS608 abre el servo; el reed switch avisa si la puerta se abre sin huella.
4. **Nube y dashboard:** cada evento se guarda en Firebase y el estado completo se publica retenido en `omnidock/servidor/saldo` para el dashboard.

### 6.2 Tabla de tópicos MQTT

| Tópico | Dirección | Contenido |
|---|---|---|
| `omnidock/sensor/moneda` | ESP32 → servidor | `{"valor": 1\|2\|5\|10}` |
| `omnidock/sensor/billete_in` | ESP32 → servidor | `{"detectado": 1}` |
| `omnidock/sensor/huella` | ESP32 → servidor | `{"id", "acceso"}` o `{"evento": "registro", "id", "exito"}` |
| `omnidock/sensor/puerta` | ESP32 → servidor | `{"abierta", "alerta"}` |
| `omnidock/cam/frame` | CAM → servidor | Foto de respaldo |
| `omnidock/actuador/motor/cmd` | servidor → ESP32 | `PULL`, `REJECT`, `STEP`, `HOLD`, `STOP` |
| `omnidock/actuador/audio/cmd` | servidor → ESP32 | `{"pista": n}` |
| `omnidock/actuador/puerta/cmd` | dashboard → ESP32 | `OPEN` / `CLOSE` |
| `omnidock/actuador/huella/cmd` | dashboard → ESP32 | `{"registrar_id": n}` |
| `omnidock/actuador/luz/cmd` | calibración → ESP32 | `ON` / `OFF` |
| `omnidock/servidor/saldo` | servidor → dashboard | Estado completo (retenido) |

### 6.3 Inteligencia artificial
- **Entrada:** foto de 160 × 120 de la ESP32-S3 CAM con los LED blancos prendidos. Se recorta la zona útil (descarta la llanta y la plataforma), calculada a partir de fotos de la ranura vacía.
- **Características:** el vector del codificador BankNote-Net (`cv2.dnn`, ONNX) más un descriptor propio de color normalizado y bordes que no depende del brillo.
- **Clasificador:** red neuronal pequeña en NumPy con 6 clases (`20`, `50`, `100`, `200`, `500`, `nada`), entrenada con aumento de datos (luz, ruido, desenfoque, giro y posición, imitando la cámara RGB565) y ejemplos "desconocidos" generados.
- **Datos:** fotos de 3 billetes distintos por denominación, metidos de las 4 formas posibles, más ranura vacía y papeles (`python ia/calibrar.py capturar …`), y 300 fotos sintéticas hechas con las imágenes oficiales de Banxico imitando el ángulo, el color y la luz de la cámara (`ia/sinteticas.py`).
- **Evaluación:** `calibrar.py entrenar` compara cinco variantes (solo descriptor propio, solo BankNote-Net, ambas, BankNote-Net con más peso al color y el conjunto de las cuatro votando) con **billetes que no vio en el entrenamiento** y guarda la mejor en `servidor/ia/modelo_billetes.npz`. El criterio principal es **0 billetes equivocados**: un rechazo solo pide volver a meterlo.
- **Decisión:** acepta solo si la probabilidad es ≥ 0.65, le gana por ≥ 0.15 a la segunda opción y la foto se parece a las del entrenamiento (lejanía ≤ 1.4). Con ≥ 0.93 basta una foto; si no, avanza el billete (hasta 6 veces) hasta juntar 3 fotos útiles, descartando las que todavía no muestran el billete.

```python
# servidor/ia/red_billetes.py — combina las fotos del mismo billete y decide
def decidir(self, evaluaciones):
    utiles = [e for e in evaluaciones if e[0] is not None]
    if not utiles:
        return None, 0.0, "sin foto"
    # las fotos del mismo billete se parecen: su evidencia suma, pero no completa
    s = sum(np.log(np.maximum(p, 1e-4)) for p, _ in utiles) * (1 if len(utiles) == 1 else 0.75)
    prob = _softmax(s[None])[0]
    orden = np.argsort(-prob)
    clase, conf = self.clases[orden[0]], float(prob[orden[0]])
    segunda = float(prob[orden[1]])
    lejania = float(np.median([l for _, l in utiles]))
    if clase == "nada":
        return None, conf, "no es un billete de la lista"
    if lejania > LEJANIA_MAXIMA:          # no se parece a nada de lo que aprendió
        return None, conf, "billete desconocido"
    if conf < PROB_MINIMA or conf - segunda < VENTAJA_MINIMA:
        return None, conf, "duda entre dos denominaciones"   # mejor devolverlo que equivocarse
    return clase, conf, f"{len(utiles)} foto(s)"
```

```python
# servidor/mqtt_bridge.py — si la IA duda, el billete avanza y se toma otra foto
fotos = []
denominacion, confianza = clasificar_billete_ia(frame, fotos)
while len(fotos) < MAX_FOTOS_BILLETE and (denominacion is None or confianza < CONFIANZA_DIRECTA):
    client.publish(TOPIC_CMD_MOTOR, "STEP")      # avanza 1-2 cm
    time.sleep(0.8)
    otra = capturar_frame_http()                 # GET /capture a la ESP32-S3 CAM
    if otra is None:
        break
    denominacion, confianza = clasificar_billete_ia(otra, fotos)
procesar_resultado_billete(client, denominacion, confianza)   # PULL o REJECT + Firebase
```

### 6.4 Monedas: barreras medidas en microsegundos

```python
# firmware/hal/dispositivos.py — RampaBarreras: la interrupción guarda cada cambio del haz
def _crear_handler(self, i):
    def handler(pin):
        if len(self.eventos) < self.MAX_EVENTOS:
            # microsegundos: una moneda rodando tapa el haz solo 0.8-4 ms
            self.eventos.append((i, pin.value() == self._nivel, time.ticks_us()))
    return handler

def _evento(self, i, cortado, t):
    ...
    # el cruce se cuenta al SALIR del haz: así se filtran rebotes y ruido
    corto = ini is not None and time.ticks_diff(t, ini) < self.MINIMO_US      # < 0.5 ms = ruido
    pegado = libre is not None and time.ticks_diff(t if ini is None else ini, libre) <= self.REBOTE_US
    if not corto and not pegado:
        self._cruce(i, t)   # la moneda llegó hasta la barrera i
```

Si una moneda deja de avanzar y ya no llega a la siguiente barrera en 1.2 s, cayó por la ventana que sigue: su valor es `VALORES[última barrera]`.

### 6.5 Ranura de billetes: umbral automático

```python
# firmware/hal/dispositivos.py — SensorDigital en modo analógico
def recalibrar(self):
    lecturas = [self.voltaje() for _ in range(12)]          # cada lectura promedia 64 muestras
    self.v_base = sum(lecturas) / len(lecturas)             # reposo, sin billete (~0.8 V)
    ruido = max(lecturas) - min(lecturas)
    self.margen_v = max(self.margen_min_v, ruido * 4.0)     # 0.90 V en config.py
    self.umbral_v = min(3.22, self.v_base + self.margen_v)  # ~1.6 V; un billete da ~2.6 V
```

`main.py` solo recalibra cuando la ranura lleva tiempo libre y el voltaje está por debajo de 2.0 V, para no tomar un billete olvidado como "reposo".

### 6.6 Huella sin falsos rechazos

```python
# firmware/hal/dispositivos.py — LectorHuellaAS608.verificar_dedo()
for intento in range(3):                      # la primera foto puede salir con el dedo apenas apoyado
    if self._codigo([0x02, 0x01]) != 0x00:
        continue                              # foto borrosa: otra foto, no es rechazo
    r = self._cmd([0x04, 0x01, 0x00, 0x00, 0x00, 0xFF])   # buscar en los IDs 0-255
    if r and r[9] == 0x00:
        return (r[10] << 8) | r[11]           # ID reconocido -> se abre el seguro
    if r and r[9] == 0x09:
        return -1                             # foto buena y NO registrada -> alerta
return None                                   # no se logró una foto útil: se reintenta
```

### 6.7 Esquema de Firebase

```text
/omnidock/
  /lecturas/{timestamp}/     {"sensor": "rampa_monedas", "valor": 5, "timestamp": "..."}
                             {"sensor": "as608", "estado": "acceso_concedido", "id": 1}
                             {"sensor": "mc38", "abierta": true}
  /eventos_ia/{timestamp}/   {"deteccion": "billete_200_mxn", "accion": "PULL_MOTOR_Y_AUDIO",
                              "confianza": 0.97, "timestamp": "..."}
  /estado_actual/            {"saldo_total", "monedas", "billetes", "puerta_abierta",
                              "historial", "firebase_sync"}
```

Reglas: lectura y escritura cerradas a clientes; solo escribe el servidor con el SDK de administrador. Detalle en [`firebase/esquema.md`](../firebase/esquema.md).

### 6.8 Carcasa
Impresa en 3D en PLA negro: 4 módulos apilables (zócalo con las protoboards, bóveda con puerta y servo, módulo de billetes con motor y cámara, clasificador con riel, huella y bocina) y una tapa con embudo y rótulos en braille. Ninguna pieza necesita soportes. Todos los cables bajan por un ducto cerrado en la esquina trasera derecha. Piezas e instrucciones en [`hardware/stl/`](../hardware/stl/).

| Frente | Corte | Explosionada |
|---|---|---|
| ![frente](../media/carcasa_frente.png) | ![corte](../media/carcasa_corte.png) | ![explosionada](../media/carcasa_explosionada.png) |

### 6.9 Problemas técnicos y su solución

| Problema | Causa | Solución |
|---|---|---|
| La ESP32 se reiniciaba al mover el motor o el servo (los LED blancos parpadeaban cada 2–3 s) | Caídas de voltaje: un cubo de 2 A daba 4.65 V y llegaban 4.10 V al VIN | Cargador de 5 V / 3 A para el circuito y la ESP32 (VIN con cable corto), 2 × 100 µF en cada placa y actuador, GND común |
| La ESP32-S3 CAM prendía su LED pero no aparecía en la red | Al encender el Wi-Fi y la cámara a la vez el voltaje caía y se reiniciaba; la tarjeta SD sumaba consumo | Fuente propia (MB102 con eliminador de 9 V), 3 × 100 µF pegados a la placa y sin tarjeta SD |
| La IP del broker cambiaba en cada red (casa, escuela) | La laptop recibe otra IP en cada Wi-Fi | Zona móvil de Windows: la laptop siempre es 192.168.137.1; `iniciar.ps1` la enciende y encuentra la cámara sola |
| Fotos de la cámara lentas o incompletas | La laptop sacaba internet de una red de 5 GHz mientras daba la zona móvil en 2.4 GHz y la antena alternaba | Internet de la laptop en 2.4 GHz (o por cable), o sin internet con respaldo local |
| Monedas rodando no se contaban | Cortan el haz solo 0.8–4 ms; se medía en milisegundos | Interrupciones medidas en microsegundos, pulsos desde 0.5 ms |
| La ranura no detectaba el billete (subía 0.15 V) | Pull-up de 100 kΩ: el receptor seguía saturado con el papel | Pull-up de 10 kΩ: 0.7 V vacío, 2.6 V con billete |
| Los LED blancos deslumbraban al sensor de la ranura | Estaban siempre prendidos | Pasaron al GPIO 23 y solo se prenden con billete |
| Servo caliente y aviso de sobrecarga del USB | Pulso PWM activo contra el cerrojo (~1 A) | Se corta el pulso 450 ms después de moverlo; servo alimentado del cargador |
| Falsos "huella denegada" | Una foto mala se tomaba como huella desconocida | Hasta 5 fotos; solo es rechazo si 3 fotos bien tomadas no coinciden con nadie |
| La huella registrada no se reconocía si el dedo se apoyaba distinto | Solo había una plantilla por usuario y el nivel de seguridad de fábrica (3/5) | Cada usuario se guarda con 3 tomas (centro, punta y de lado, IDs n, n+100 y n+200) y el nivel de seguridad baja a 2/5 |
| Billete fantasma: "billete no reconocido" sin meter nada | El cable del LED emisor de la ranura se soltó al acomodar los LED blancos; el receptor marcaba 3.3 V fijos | Se reconectó (reposo 1.26 V) y el margen quedó en 0.50 V, para detectar también billetes metidos a medias (~1.9 V) |
| Reinicios por watchdog sin broker | `connect()` bloqueaba 12–15 s | Conexión MQTT no bloqueante y modo autónomo sin Wi-Fi |
| Falsos contactos | Dupont flojos en patas de sensores | Cables soldados con termofil y guía de medición con multímetro |

---

## 7. Resultados

- **Video demostrativo:** ✍️ *enlace de YouTube (no listado)*
- **Repositorio:** `semestres/ago-dic-2026/equipo-23-omnidock`

### 7.1 Fotos del prototipo final
✍️ *Agregar `media/prototipo-frontal.jpg` y `media/circuito.jpg` (prototipo cerrado, sin cables sueltos).*

| Vista frontal | Circuito |
|---|---|
| ![frontal](../media/prototipo-frontal.jpg) | ![circuito](../media/circuito.jpg) |

### 7.2 Mediciones en el prototipo

| Prueba | Resultado |
|---|---|
| Barreras de monedas (D13, D14, D26, D33) | Haz libre 0.01–0.09 V; con moneda ~2.8 V |
| Ranura de billetes (D32) | Sin billete 1.2–1.45 V según la luz del lugar; con billete 2.40 V (diferencia 0.95–1.1 V); los LED blancos solo la cambian ~40 mV |
| Lector de huella | Reconoce la huella registrada (3 tomas por usuario) aunque el dedo se apoye en otra posición; otro dedo se niega |
| DFPlayer | 13 audios al volumen máximo |
| Servo | Abre y cierra sin calentarse |
| Pruebas de software (simuladas) | Monedas 33/33 escenarios, flujo de billete 5/5, servidor 9/9, luz 4/4 |

### 7.3 Inteligencia artificial
**Datos.** Se tomaron 204 fotos con la cámara montada en la alcancía: 3 billetes distintos de cada valor ($20, $50, $100, $200 y $500), metidos de las 4 formas posibles con 3 fotos cada vez, más 20 fotos de papeles y recibos y 4 de la ranura vacía. `python ia/calibrar.py entrenar` evalúa cada variante con **billetes que esa red nunca vio** (se deja fuera un billete de cada valor, 3 fotos por decisión).

**Primer entrenamiento** (todas las fotos, criterio estricto: probabilidad ≥ 0.85 y ventaja ≥ 0.35):

| Variante de red | Billetes bien | Rechazados | Equivocados |
|---|---|---|---|
| Solo descriptor propio (`propia`) | 43 / 60 | 13 | 4 |
| Solo BankNote-Net (`preentrenada`) | 47 / 60 | 13 | 0 |
| Ambas (`ambas`) | 48 / 60 | 11 | 1 |

**Mejoras.** Al revisar las fotos, 32 no mostraban el billete (la llanta aún no lo llevaba bajo la cámara o entró chueco y solo se veían las monedas del depósito). Las que solo muestran monedas pasaron a la clase `nada`, para que la red aprenda a rechazar cuando el billete no está a la vista, y 5 con un pedazo de billete se descartaron. Además:
- **Fotos sintéticas** (`servidor/ia/sinteticas.py`): 300 vistas generadas con las imágenes oficiales de Banxico, imitando la cámara (el billete se ve ~2.7 veces más grande que la imagen oficial, girado hasta ±25° y por cualquier extremo, con el tinte rosado de la cámara, la mancha de los LED y la sombra de la llanta tomadas de fotos reales). Solo se usan para entrenar; el examen es siempre con fotos reales.
- **Variante `color`**: BankNote-Net más el descriptor de color con 1.5 veces más peso.
- **Criterio flexible**: probabilidad ≥ 0.65, ventaja ≥ 0.15 y lejanía ≤ 1.4, elegido después de comparar cuatro niveles con y sin sintéticas.

**Más fotos y nueva iluminación.** La prueba en vivo con ese modelo solo reconoció bien el billete de $500: muchas fotos se tomaban antes de que el billete llegara a la cámara y el reflejo de los LED quemaba el centro de la imagen. Se corrigió así:
- Los LED se difuminaron con papel y se inclinaron para que su reflejo no llegue a la cámara.
- El servidor revisa que el billete esté a la vista (al menos 30 % de la zona útil iluminada) y lo avanza hasta 6 veces hasta juntar 3 fotos útiles.
- Se tomaron 4 rondas más de fotos, incluyendo el billete de $100 de la generación anterior, y se borraron a mano las fotos mal tomadas (billete equivocado, solo monedas o imagen quemada).

**Entrenamiento final** (421 fotos reales de 45 billetes físicos + 300 sintéticas, criterio flexible; 147 decisiones de examen con billetes no vistos):

| Variante de red | Billetes bien | Rechazados | Equivocados |
|---|---|---|---|
| Solo descriptor propio (`propia`) | 137 / 147 | 7 | 3 |
| Solo BankNote-Net (`preentrenada`) | 139 / 147 | 6 | 2 |
| Ambas (`ambas`) | 143 / 147 | 2 | 2 |
| **BankNote-Net + color (`color`)** | **144 / 147** | **2** | **1** |
| Conjunto de las 4 redes votando (`conjunto`) | 143 / 147 | 3 | 1 |

Se eligió **`color`**: reconoce el **98 %** de los billetes que nunca vio (antes 78 %). Su único error fue un billete de $50 del que solo había 3 fotos, leído como $100 con confianza baja (0.66); en la alcancía una confianza así hace que el billete avance y se tome otra foto antes de decidir. El conjunto de redes no mejoró el resultado porque todas fallaron en ese mismo billete: el límite está en la cantidad de fotos de cada billete, no en el número de redes. Las pruebas de rechazo dieron **0 de 20** papeles y **0 de 31** fotos sin billete aceptados.

**Cámara reubicada: fotos nuevas y entrenamiento definitivo.** Al abrir la caja la cámara cambió de ángulo y la prueba en vivo volvió a fallar (solo reconocía bien el de $100). Se fijó la cámara, se quitaron del entrenamiento las fotos de objetos que no son billetes y se tomó una ronda nueva con 3 billetes más de cada valor en las 4 posiciones (170 fotos, de las que se descartó 1 borrosa). Con 580 fotos reales de 60 billetes físicos más 300 sintéticas (202 decisiones de examen):

| Variante de red | Billetes bien | Rechazados | Equivocados |
|---|---|---|---|
| Solo descriptor propio (`propia`) | 189 / 202 | 8 | 5 |
| Solo BankNote-Net (`preentrenada`) | 191 / 202 | 6 | 5 |
| Ambas (`ambas`) | 196 / 202 | 4 | 2 |
| **BankNote-Net + color (`color`)** | **196 / 202** | **6** | **0** |
| Conjunto de las 4 redes votando (`conjunto`) | 195 / 202 | 6 | 1 |

Se eligió otra vez **`color`**: reconoce el **97 %** de los billetes que nunca vio y **no se equivocó en ninguno**; cuando duda, devuelve el billete. El modelo depende del ángulo de la cámara: si se mueve, hay que repetir las fotos y entrenar.

---

## 8. Conclusiones

### 8.1 Conclusión grupal
OmniDock integró en un solo dispositivo sensores, actuadores, una cámara con inteligencia artificial, comunicación MQTT, una base de datos en la nube y un dashboard. La arquitectura HAL nos permitió probar cada componente por separado y cambiar pines o circuitos sin tocar la lógica, lo que fue clave cuando el hardware real no se comportó como en el diseño: la ranura de billetes, las monedas rodando y el servo se resolvieron midiendo en el prototipo y ajustando una resistencia o un tiempo, no rehaciendo el programa. Aprendimos que en un sistema embebido la parte eléctrica (alimentación, tierras comunes, falsos contactos) pesa tanto como el código, y que en la IA es mejor rechazar un billete dudoso que equivocarse, porque el usuario confía en lo que escucha.

✍️ *Revisen y ajusten este párrafo entre los tres.*

### 8.2 Conclusiones individuales
- **Israel Domínguez Zendejas:** ✍️ *reflexión sobre los retos técnicos (IA, latencia, hardware) y lo que aprendió.*
- **Jesús Fernández Olmos:** ✍️
- **Emilio Uriel Rocha Manzano:** ✍️

---

## 9. Referencias

Banco de México. (s. f.). *Billetes y monedas*. https://www.banxico.org.mx/billetes-y-monedas/

Banks, A., Briggs, E., Borgendale, K., & Gupta, R. (Eds.). (2019). *MQTT version 5.0* (OASIS Standard). OASIS. https://docs.oasis-open.org/mqtt/mqtt/v5.0/mqtt-v5.0.html

Bradski, G. (2000). The OpenCV library. *Dr. Dobb's Journal of Software Tools*.

DFRobot. (s. f.). *DFPlayer Mini SKU: DFR0299*. https://wiki.dfrobot.com/DFPlayer_Mini_SKU_DFR0299

Eclipse Foundation. (s. f.). *Eclipse Mosquitto: An open source MQTT broker*. https://mosquitto.org/

Espressif Systems. (s. f.). *ESP32 series datasheet*. https://www.espressif.com/sites/default/files/documentation/esp32_datasheet_en.pdf

Google. (s. f.). *Firebase Realtime Database*. https://firebase.google.com/docs/database

Harris, C. R., Millman, K. J., van der Walt, S. J., et al. (2020). Array programming with NumPy. *Nature, 585*, 357–362. https://doi.org/10.1038/s41586-020-2649-2

MicroPython. (s. f.). *Quick reference for the ESP32*. https://docs.micropython.org/en/latest/esp32/quickref.html

Oviedo, F., Vinnakota, S., Seleznev, E., Malhotra, H., Shaikh, S., & Lavista Ferres, J. (2022). *BankNote-Net: Open dataset for assistive universal currency recognition*. arXiv. https://doi.org/10.48550/arXiv.2204.03738

Pan, S. J., & Yang, Q. (2010). A survey on transfer learning. *IEEE Transactions on Knowledge and Data Engineering, 22*(10), 1345–1359. https://doi.org/10.1109/TKDE.2009.191

STMicroelectronics. (2000). *L298: Dual full-bridge driver* [Hoja de datos]. https://www.st.com/resource/en/datasheet/l298.pdf
