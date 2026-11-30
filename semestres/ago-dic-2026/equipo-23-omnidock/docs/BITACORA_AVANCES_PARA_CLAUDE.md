# 📋 Bitácora Completa de Pruebas de Hardware, Hallazgos y Cambios de Código — OmniDock

> **Propósito de este documento:** Informe detallado de todo lo que se probó pieza por pieza en el hardware físico, los problemas reales que aparecieron, las mediciones de voltaje obtenidas en Thonny/multímetro, las decisiones de diseño eléctrico/mecánico tomadas y todos los cambios aplicados al código y a la documentación durante la sesión en Antigravity.

---

## 1. Pruebas de Hardware Pieza por Pieza y Descubrimientos Físicos

Se desarmó el circuito y se probaron individualmente los **7 subsistemas físicos** con scripts aislados en Thonny antes de ensamblar la alcancía.

### 1.1 Sensores Infrarrojos de 5 mm (Barreras de Monedas — GPIO 13, 14, 26, 33)
- **Problema inicial:**
  - Los pares de 5 mm comprados venían con las dos patas cortadas del mismo tamaño.
  - Al conectarlos asumiendo el estándar común (transparente = emisor LED IR con `150 Ω`, negro = receptor fototransistor con `10 kΩ`), en Thonny el pin siempre leía `1` (`3.30 V`) o se quedaba clavado en `1.22 V` en polarización directa, sin importar qué tanto se acercaran.
- **Descubrimiento clave con multímetro y ADC:**
  - En el paquete de sensores comprados, **los colores de cápsula vienen al revés**:
    - **Cápsula NEGRA = LED IR Emisor (`940 nm`)**, con caída de voltaje directo $V_f \approx 1.22\text{ V}$.
    - **Cápsula TRANSPARENTE = Fototransistor Receptor**.
  - Al intercambiarlos de lugar con la resistencia original de `10 kΩ` en el receptor y `150 Ω` en el emisor, el voltaje apenas bajaba de `3.30 V` a `2.01 V` teniendo los sensores casi pegados punta con punta. Como `2.01 V` está por encima del umbral lógico bajo de la ESP32 (`< 0.80 V`), digitalmente seguía leyendo `1`.
- **Solución calibrada y probada en hardware:**
  - **En el emisor (LED IR negro):** resistencia de **`100 Ω`** a `3.3 V` (`3V3`) y cátodo a `GND` (da más potencia de emisión IR sin exceder el límite del LED).
  - **En el receptor (fototransistor transparente):** resistencia pull-up externa de **`100 kΩ`** entre `3.3 V` y el pin GPIO, y emisor a `GND`.
  - **En el firmware (`RampaMedidor` en `firmware/hal/dispositivos.py`):** se eliminó el `Pin.PULL_UP` interno (`Pin(num, Pin.IN)` en lugar de `Pin(num, Pin.IN, Pin.PULL_UP)`), porque la resistencia interna de `~45 kΩ` de la ESP32 en paralelo con `100 kΩ` bajaba la resistencia equivalente a `~31 kΩ` y restaba sensibilidad.
- **Resultado medido en Thonny:**
  - **Haz libre (apuntando de frente a ~5 mm):** **`0.02 V`** (lógico `0` sólido).
  - **Haz cortado por moneda:** **`2.81 V`** (lógico `1` sólido).
  - Probado también con rendija de cartón de `0.8 mm` y lectura digital rápida: corta y libera sin falsos disparos.

---

### 1.2 Sensor Infrarrojo de la Ranura de Billetes (GPIO 32) — Reemplazo del último FC-51
- **Decisión de hardware:**
  - Se decidió eliminar también el módulo FC-51 de la ranura de billetes y usar un **5.º par de 5 mm (LED IR negro + fototransistor transparente)** porque es más compacto, confiable y no requiere ajustar potenciómetro.
  - **Montaje físico en `04_P3_billetes.stl` (sin reimprimir P3):** El fototransistor transparente se mete desde abajo en el orificio redondo de `Ø 8 mm` que ya tiene impresa la plataforma de billetes (`x = -25, z = 66`, quedando al ras del piso para no atorar el billete) y el LED IR negro se fija arriba en el poste interior de la pared frontal (`x = -25, y = 30`) apuntando hacia abajo.
- **Problema encontrado al probar con billetes reales:**
  - Con las resistencias de las monedas (`100 Ω` y `100 kΩ`), **la luz infrarroja de 940 nm atravesaba el papel/polímero del billete** (`0.08 V` sin nada y `0.12 V` con el billete en medio). Las monedas sí lo tapaban por ser de metal sólido, pero los billetes son translúcidos al IR fuerte.
- **Solución calibrada y probada en hardware:**
  - Se bajó la potencia del emisor y la ganancia del receptor cambiando las resistencias de esta 5.ª barrera a:
    - **`1 kΩ`** en el **LED IR negro** (a `3.3 V`).
    - **`10 kΩ`** en el **fototransistor transparente** (a `3.3 V` y `GPIO 32`).
  - Con `1 kΩ` y `10 kΩ`, la luz IR suave llega bien al receptor cuando la ranura está vacía, pero **ya no tiene fuerza para atravesar el billete**:
    - **Sin billete (libre):** midió **`0.18 V`** (y en pruebas con luz ambiental intensa hasta `1.77 V`).
    - **Con billete:** subió inmediatamente a **`2.45 V – 2.84 V`**.
  - **En el firmware (`SensorDigital` en `firmware/hal/dispositivos.py` y `firmware/main.py`):**
    - Como `GPIO 32` pertenece al **`ADC1`** (`ADC1_CH4`, que funciona siempre incluso con el Wi-Fi activo, a diferencia del `ADC2`), se dotó a `SensorDigital` de lectura por voltaje (`umbral_v`) usando `ADC(Pin(32))` con `ATTN_11DB` y umbral **`UMBRAL_IR_BILLETE_V = 1.00 V`** (`< 1.00 V` = libre `0`, `>= 1.00 V` = billete `1`), además del método `detectando()`.

---

### 1.3 Motor TT con Llanta + Puente H L298N (GPIO 18, 19, 21) + Sincronía con Sensor del Billete
- **Problemas encontrados al probar en banco:**
  1. Al principio solo giraba en un sentido (`j`) y no en el otro (`e`): se encontró que el cable de `GPIO 19` estaba conectado por error en `IN3` del L298N en vez de `IN2`. Al pasarlo a `IN2` giró en ambos sentidos (`PULL` hacia adentro = `in1=1, in2=0`; `REJECT` hacia afuera = `in1=0, in2=1`).
  2. Alimentado con `5 V`, el puente H L298N tiene una caída interna de `~1.8–2.0 V`. Con `PWM = 650` (pasos de foto) y `PWM = 850`, el motor no tenía suficiente par para vencer la fricción estática en pulsos cortos (`0.12 s` / `0.08 s`).
  3. Al detener scripts con el botón *Stop* en Thonny, el canal `PWM(Pin(21))` de MicroPython a veces se quedaba trabado en `0` en el siguiente reinicio suave.
  4. Al probar el sensor `GPIO 32` junto con el motor, como el sensor está cerca de la entrada de la ranura (`z = 66`) y la llanta está más adentro, **el motor arrancaba y se detenía en el aire en cuanto la punta del billete cortaba el haz, antes de que la mano terminara de acercar el billete hasta la llanta**.
  5. Además, al poner una espera de `0.60 s` y volver a checar `if not hay_billete():` antes de girar la llanta, si una ventana transparente del billete de polímero quedaba sobre el haz a los `0.60 s`, cancelaba el arrastre por error.
- **Soluciones aplicadas en `firmware/hal/dispositivos.py` y `firmware/main.py`:**
  - En `MotorTraccion`, el pin `ENA` (`GPIO 21`) ahora limpia cualquier PWM previo (`PWM(Pin(pin_ena)).deinit()`) y opera como salida digital al **100% de potencia** (`Pin(21, Pin.OUT)`).
  - Se agregó `ESPERA_ENTRADA_BILLETE = 0.60 s` desde que `GPIO 32` detecta la punta del billete hasta que arranca la llanta (sin cancelar después de los `0.60 s`), dándole tiempo natural al usuario de empujar el billete hasta topar con la goma.
  - Se calibraron los tiempos reales con `100%` de potencia:
    - `TIEMPO_ARRASTRE_FOTO = 0.50 s` (muerde el billete y lo deja bajo la cámara).
    - `TIEMPO_PASO_FOTO = 0.16 s` (avance corto `STEP` entre fotos).
    - `PULL` y `REJECT` completos = `2.0 s`.

---

### 1.4 Servomotor del Seguro MG90S (GPIO 2)
- **Hallazgo en prueba física:** El sentido de giro estaba al revés respecto a la posición en que traba el gancho de la puerta.
- **Cambio en `ServoSeguro` (`firmware/hal/dispositivos.py`):** Se invirtieron los ciclos de trabajo:
  - **`cerrar()` (trabado):** `duty = 77`
  - **`abrir()` (liberado):** `duty = 26`

---

### 1.5 Sensor Magnético de Puerta Reed Switch MC-38 (GPIO 15)
- **Probado en hardware:** Conectado entre `GPIO 15` (con `Pin.PULL_UP` interno) y `GND`. Con imán cerca marca `0` (puerta cerrada) y sin imán marca `1` (puerta abierta).

---

### 1.6 Lector Biométrico de Huella AS608 (UART2: TX → GPIO 4, RX → GPIO 5)
- **Probado en hardware:** Se probó la clase nueva `LectorHuellaAS608` (lectura de paquete completo con encabezado, longitud y checksum). Registró huella y validó dedo autorizado y dedo no registrado sin fallos.
- **Hallazgo de cableado:** Se confirmó que el pin **`VA` (alimentación táctil) NO necesita conectarse** porque no se usa el cable `TCH`; basta con **4 cables**: `V` a `3.3 V`, `GND` a `GND`, `TX` a `D4` y `RX` a `D5` (dejando `VA`, `TCH`, `D+`, `D-` libres).

---

### 1.7 Reproductor de Audio DFPlayer Mini + Bocina (UART1: TX = GPIO 27, RX = GPIO 25)
- **Problema inicial en prueba:** Al enviarle comandos por UART no respondía ni encendía.
- **Causa encontrada:** Faltaba conectar el cable de **`GND` común** entre la ESP32 y el Pin 7 (`GND`) del DFPlayer (y alimentar el Pin 1 `VCC` con `5 V`, ya que a `3.3 V` el DFPlayer no opera).
- **Resultado:** Al unir el `GND` de la ESP32 con el Pin 7 del DFPlayer y alimentarlo con `5 V`, reprodujo las pistas `0001.mp3` a `0013.mp3` de la carpeta `/mp3/` usando el comando `0x12` fuerte y claro.

---

### 1.8 Cámara Freenove ESP32-S3 WROOM CAM (`GC0308`) + Nueva Posición + 3 LEDs Blancos + Streaming a ~13.8 FPS
- **Problemas iniciales encontrados al correr `cam_s3.py`:**
  1. **Lentitud extrema (`~0.1 – 1 FPS`):**
     - La cámara intentaba conectarse cada 10 s al broker MQTT (`[Errno 113] ECONNABORTED`) y durante el timeout de conexión **congelaba por completo** el servidor HTTP.
     - Cada cuadro de `/ver` abría y cerraba una conexión TCP nueva, encendía el LED y hacía una espera bloqueante de `700 ms`.
     - Los métodos `set_whitebal()`, `set_exposure_ctrl()` y `set_gain_ctrl()` lanzaban advertencias de obsoleto y error (`Invalid setting` / `Failed to set`) en el driver del sensor GC0308.
  2. **Al subir al primer streaming (`esp32_camara.py` base), daba solo `2.0 – 4.1 FPS` (`75–154 KB/s`):**
     - Cada cuadro `160×120 RGB565` pesaba `38.4 KB` (28 paquetes TCP).
     - Enviar los `4 bytes` del tamaño en un `sock.send()` separado de la imagen con `TCP_NODELAY` activaba el freno de **`200 ms` de *Delayed-ACK* en Windows**, y Chrome abría un 2.º socket fantasma (*preconnect*).
  3. **Iluminación y enfoque:**
     - En su soporte original junto a la llanta estaba demasiado cerca del billete.
     - Un LED blanco conectado a `GPIO 14` (`3.3 V`) casi no alumbraba porque el voltaje directo de un LED blanco es `~3.1 V` (`3.3 V - 3.1 V = 0.2 V`).
- **Soluciones implementadas y probadas en hardware:**
  1. **Nueva ubicación física de la cámara en `P3`:** Se colocó la cámara **acostada junto a la pared divisoria de las monedas** (donde antes estaban las repisas para los FC-51 de monedas). Con esos centímetros extra de distancia focal, **el lente enfoca súper nítido casi todo el billete** (se leen perfectamente el `"100"`, `"PESOS"`, la cenefa y hasta el folio; la llanta solo tapa una esquina abajo a la derecha).
  2. **3 LEDs blancos directos a `5 V`:** En lugar de alimentarlos desde `GPIO 14` (`3.3 V`), se colocan **3 LEDs blancos en paralelo conectados directo al riel de `5 V` y `GND`**, cada uno con su propia resistencia de **`100 Ω`** (`~19 mA` por LED, `~0.06 A` en total). Así iluminan con máxima potencia todo el tiempo sin gastar pines ni requerir transistores.
  3. **Motor Turbo en `firmware/cam/cam_s3.py` (probado a `12.2 – 13.8 FPS` reales en el navegador):**
     - CPU a **`240 MHz`** (`machine.freq(240000000)`), ahorro de energía Wi-Fi desactivado (**`PM_NONE`**), `XCLK = 20 MHz`, `2 buffers` en PSRAM y `GrabMode.LATEST`.
     - Se eliminó el cliente MQTT de la cámara: ahora la cámara se dedica 100% a servir HTTP sin bloquearse jamás.
     - Para `/stream` (y `/ver`), una función compilada a código máquina nativo con **`@micropython.viper`** (`_empacar_stream`, toma `0.15 ms`) submuestrea la imagen a `80×60` RGB565 (`9.6 KB`, 4 veces más ligera) y la escribe dentro de un **único buffer pre-asignado `_BUF_STREAM` de `9604 bytes`** que ya incluye los `4 bytes` del encabezado al inicio, enviándolo en una sola llamada C `sock.sendall(_BUF_STREAM)`. Eso eliminó el freno de `200 ms` de Windows y subió la velocidad real medida a **`13.8 FPS` (`1057 kbit/s`)**.
     - Para `/capture` (y `/frame`), sigue entregando la foto completa a **`160×120` (`38.4 KB`)**.
     - Se limpiaron automáticamente los sockets vacíos de *preconnect* del navegador a los `1.5 s`.
     - **Arranque en frío (*cold boot*) blindado:** al encender espera `0.8 s`, reintenta `cam.init()` hasta 3 veces si el sensor GC0308 aún no despierta y hace `machine.reset()` ante cualquier error fatal (además se verificó que con Thonny abierto hay que usar `Ctrl+D` o desconectar Thonny porque Thonny envía `Ctrl+C` al detectar un reset).
  4. **Captura `/capture` (`160×120`) con respaldo a `/stream` (`80×60`) en la PC (`servidor/ia/clasificador.py`, `servidor/mqtt_bridge.py` y `servidor/ia/calibrar.py`):**
     - `clasificador.py` decodifica tanto `160×120` como `80×60` RGB565 con **expansión de 5/6 a 8 bits por replicación** (`(r5 << 3) | (r5 >> 2)`), lo que produce colores más vivos y claros.
     - `capturar_frame_rapido(ip)` pide **primero `/capture` (`160×120`, 4 veces más detalle ya que el billete está detenido)** y solo si no contesta cae como respaldo al hilo `FlujoCamara` (`/stream` de `80×60`). Así tanto `calibrar.py` como `mqtt_bridge.py` entrenan y clasifican siempre con la misma calidad de imagen `160×120`.
     - En `servidor/ia/red_billetes.py` y `servidor/mqtt_bridge.py` se mantienen los **umbrales estrictos** (`PROB_MINIMA = 0.85`, `VENTAJA_MINIMA = 0.35`, `LEJANIA_MAXIMA = 1.0`, `CONFIANZA_DIRECTA = 0.93`) para evitar confundir una denominación con otra (ej. abonar `$20` en lugar de `$200`). En pruebas sintéticas logró 60/60 sin equivocados en las 3 redes y 0 errores con luz al 90, 60 y 40 %.
     - **Nota técnica revisada sobre `/capture` con `/stream` abierto:** `mqtt_bridge.py` (al arrancar) y `calibrar.py` (en `pedir_foto()`) llaman a `obtener_flujo(IP_ESP32_CAM)` de entrada, lo cual mantiene abierto un cliente `/stream` (`80×60` a ~110 KB/s) desde la PC incluso cuando todas las fotos se toman por `/capture` (`160×120`). Si se nota que `/capture` tarda más de `~0.4 s` o compite por ancho de banda cuando `/ver` también está abierto en el navegador, basta con quitar la llamada previa a `obtener_flujo(IP_ESP32_CAM)` en `mqtt_bridge.py` y `calibrar.py` para que `FlujoCamara` solo se abra dentro del fallback de `capturar_frame_rapido()` cuando `/capture` falle.

---

## 1.9 Revisión Cruzada y 4 Ajustes Adicionales (Claude + Antigravity)

1. **Umbrales estrictos en `red_billetes.py` y `mqtt_bridge.py`:** `PROB_MINIMA = 0.85`, `VENTAJA_MINIMA = 0.35`, `LEJANIA_MAXIMA = 1.0`, `CONFIANZA_DIRECTA = 0.93`. Un rechazo solo pide volver a meter el billete; un error de denominación descuadraría el saldo.
2. **Prioridad a `/capture` (`160×120`) en `capturar_frame_rapido()` (`clasificador.py`):** Pide primero `/capture` (`160×120`) y cae a `/stream` (`80×60`) si no responde.
3. **Script `firmware/pruebas/prueba4_billete.py` (nuevo):** Mide en Thonny durante 20 s el voltaje de `GPIO 32` (10 s sin billete variando la luz ambiental y 10 s metiendo/sacando billetes) para verificar que la luz exterior no supere `UMBRAL_IR_BILLETE_V = 1.00 V` una vez montado en `P3`.
4. **Reglas de Firebase cerradas (`firebase/reglas.json`):** `.read: false` y `.write: false`, ya que solo `mqtt_bridge.py` escribe mediante `firebase_admin` (que no pasa por las reglas públicas) y el dashboard lee por MQTT WebSockets. Falta publicarlas en la consola web de Firebase.

---

## 2. Solución de Alimentación Eléctrica (Sin Regulador MB102 para Potencia)

- **Por qué no basta la MB102:** El regulador AMS1117-5.0 de la MB102 entrega `~0.7 A` máximo (y menos cuando se calienta). El consumo real medido/calculado del sistema completo es de **`~0.58 A` en reposo** (2 ESP32 con Wi-Fi + 3 LEDs blancos + 5 barreras IR + AS608) y **`~1.5 A – 2.0 A` en pico** (cuando suenan los audios del DFPlayer y gira el motor L298N o el servo MG90S).
- **Cómo se va a alimentar directo de la pared de la casa:**
  - Se usará un **cubo cargador de celular de `5 V / 3 A`** con un **cable USB pelado** (cable rojo = `+5 V`, cable negro = `GND`, cables blanco y verde de datos cortados y aislados; verificado con multímetro antes de conectar).
  - Para que los cables del cargador no se zafen de la protoboard, se sujetarán con una **clema/bornera de tornillo de 2 pines paso `2.54 mm`** (o puntas Dupont soldadas/trenzadas y encintadas) y se hará un **nudo simple en el cable grueso por dentro de la ranura izquierda del zócalo `01_P1_zocalo.stl`** como alivio de tensión.
- **Distribución en las 2 protoboards de 830 puntos en `P1`:**
  - **Todas las líneas AZULES (`-`) unidas = `GND` COMÚN** para absolutamente todos los módulos.
  - **Línea ROJA 1 (`+` de la protoboard delantera) = `+5 V` directos del cargador de `3 A`:** alimenta `VIN` de la ESP32 principal, `5V` de la ESP32-S3 CAM, bornera `12V` del L298N, cable rojo del servo MG90S, Pin 1 (`VCC`) del DFPlayer Mini (con un **capacitor electrolítico de `470–1000 µF`** clavado justo al lado del DFPlayer entre `+5 V` y `GND`) y los **3 LEDs blancos** (cada uno con su resistencia de `100 Ω`).
  - **Línea ROJA 2 (`+` de la protoboard trasera) = `+3.3 V` saliendo del pin `3V3` de la ESP32 principal:** alimenta únicamente las **5 barreras IR** (4 de monedas con `100 Ω`/`100 kΩ` y 1 de billetes con `1 kΩ`/`10 kΩ`) y el pin `V` del lector **AS608** (`~0.15 A` en total, muy por debajo de los `0.5 A` que entrega el regulador `3V3` de la ESP32).

---

## 3. Otros Cambios Autorizados y Aplicados en el Código

1. **`firmware/config.py` limpio y con doble red automática (`REDES`):**
   - Se quitaron todas las constantes físicas de `config.py` y `config.example.py` (dejándolas en `main.py` y `cam_s3.py`) para que `config.py` solo contenga credenciales de red y MQTT.
   - Se agregó la lista `REDES` en orden de prioridad:
     1. Red de la escuela: `ProfesoresTecNM-UF` → broker `192.168.200.111`.
     2. Red de casa: `Megacable_2.4G_D6A8` → broker `192.168.1.15`.
   - Tanto `main.py` como `cam_s3.py` prueban primero la red de la escuela (~10 s) y, si no está disponible, conectan automáticamente a la red de casa y actualizan `MQTT_BROKER`.
2. **Comando MQTT `"HOLD"` para calibración (`firmware/main.py` y `servidor/ia/calibrar.py`):**
   - En `main.py` (`TOPIC_CMD_MOTOR`), el comando `"HOLD"` reinicia `billete["ts"] = time.ticks_ms()` **solo si `billete["activo"]` es `True`**, sin cambiar el límite de `60 s` (`ESPERA_RESPUESTA_MS = 60000`) del uso normal.
   - En `calibrar.py`, la función `esperar_enter()` manda `"HOLD"` cada `20 s` en un hilo en segundo plano mientras espera `Enter` (en `capturar`, `probar` y `avanzar`), `pedir_foto()` manda `"HOLD"` antes de cada captura, y al terminar manda `"REJECT"`. (Se simularon y comprobaron los 3 escenarios: con billete activo por 95 s, sin billete activo y con `calibrar.py` cerrado a medias expulsando a los 60 s del último `HOLD`).
   - Se corrigió el comentario de `papel` en `calibrar.py` de `12` a `20`.
3. **Aviso de IP de la cámara al arrancar (`servidor/mqtt_bridge.py` y `servidor/ia/calibrar.py`):**
   - No tienen la IP de casa fija en el código; al iniciar imprimen la IP que están usando y muestran un aviso con el comando de PowerShell (`$env:OMNIDOCK_IP_CAM = "IP_DE_TU_CAMARA"`) si la variable de entorno no está definida.
4. **Actualización de toda la documentación (`.md`):**
   - Se actualizaron `PROMPT_ANTIGRAVITY.md`, `hardware/InstruccionesArmado.md`, `hardware/carcasa3d/stl/README.md`, `README.md`, `docs/Hal.md`, `hardware/README.md` y `hardware/carcasa3d/DisenoCarcasa.md` con las 5 barreras IR de 5 mm, la tabla de 30 tornillos M3×10 + 1 M3×50, el comando `node generar_stl.mjs salida_prueba` en carpeta aparte y la guía completa de armado piso por piso.

---

## 4. Qué Falta por Hacer (Siguientes Pasos)

1. **Ensamblar físicamente todos los pisos (`P1` a `P4`)** siguiendo `hardware/InstruccionesArmado.md` con la clema/cargador de `5 V / 3 A` y los 3 LEDs blancos con `100 Ω` a `5 V`.
2. **Asegurar que ambas placas tengan la última versión subida:**
   - **ESP32 Principal:** `firmware/config.py` → `/config.py`, `firmware/hal/dispositivos.py` → `/hal/dispositivos.py`, `firmware/main.py` → `/main.py`.
   - **ESP32-S3 CAM:** `firmware/config.py` → `/config.py`, `firmware/cam/cam_s3.py` → `/main.py`.
3. **Probar el riel de monedas (`06_P4b_cartucho_riel_sensores.stl`, 4 ventanas; el riel medidor quedó descartado)** con las 4 barreras montadas usando `firmware/pruebas/prueba3_monedas.py` y monedas reales de `$1, $2, $5 y $10`.
4. **Capturar fotos reales y entrenar la IA de billetes (`servidor/ia/calibrar.py`)** con la cámara y los 3 LEDs ya fijos en su posición definitiva (con Mosquitto prendido y `mqtt_bridge.py` apagado):
   - `$env:OMNIDOCK_IP_CAM = "192.168.1.13"`
   - `python ia/calibrar.py capturar nada vacio 4`
   - `python ia/calibrar.py capturar <20|50|100|200|500> <A|B|C>`
   - `python ia/calibrar.py capturar nada papel 20`
   - `python ia/calibrar.py entrenar`
   - `python ia/calibrar.py probar`
5. **Prueba integral final** con `mqtt_bridge.py`, el dashboard web (`interfaz/index.html`) y Firebase.

---

## 5. Revisión de Claude (29-nov-2026)

### Fallas corregidas en el firmware
1. **Huella:** si la foto del dedo salía mal, `verificar_dedo()` devolvía `-1` ("huella NO registrada", alarma y rechazo publicado) aunque el dedo sí estuviera registrado. Ahora una mala foto se reintenta hasta 3 veces y, si no sale, devuelve `None` (no cuenta como rechazo). Solo es `-1` cuando la foto salió bien y el lector dice que no está registrada.
2. **Ranura de billetes:** al devolver un billete, si el usuario tardaba en sacarlo, el sensor se **recalibraba con el billete puesto** y ya no detectaba ningún billete nuevo hasta reiniciar. Ahora solo recalibra si el voltaje es menor a `V_MAX_RECALIBRAR_IR` (2.0 V): cambio de luz sí, billete no.
3. **Ranura de billetes:** el margen del umbral era de solo 12 mV (ruido = billete fantasma). Ahora es el mayor entre 0.30 V (`MARGEN_IR_BILLETE_V`) y 4 veces el ruido.
4. **Monedas:** `main.py` usaba el riel medidor descartado por defecto. Ahora usa siempre `RampaBarreras` (riel de 4 ventanas). Se quitaron `RampaMonedas` (FC-51) y `RampaMedidor`.
5. **Monedas:** en la barrera 0 un corte de menos de 5 ms vuelve a contar como ruido (si no, crea monedas falsas). En las barreras 1-3 se siguen aceptando pulsos rápidos.
6. **Ciclo principal:** solo atrapaba errores de red; cualquier otro error detenía todo hasta el watchdog. Ahora se reporta y sigue.
7. **Huella en el ciclo:** no se consulta mientras hay un billete en proceso, y se quitó la pausa de 1.5 s tras cada lectura (el lector ya no repite hasta que quitan el dedo).

### Fallas corregidas en el servidor
1. Un mensaje MQTT mal formado tumbaba `mqtt_bridge.py`. Ahora se ignora con un aviso.
2. El saldo se modificaba desde dos hilos a la vez: ahora hay un candado.
3. Rutas de `credenciales_firebase.json`, `estado_boveda.json` y `ultima_captura_billete.jpg` fijas junto al código (antes dependían de la carpeta desde donde se arrancaba).
4. El respaldo del saldo se escribe en un archivo temporal y luego se reemplaza (no se corrompe si se va la luz).
5. Compatible con paho-mqtt 1.6 y 2.x; si Mosquitto no está prendido, espera y reintenta en vez de cerrarse; `requirements.txt` con versiones mínimas.

### Carpetas
Pruebas de Thonny a `firmware/pruebas/`, `generar_audios.py` a `firmware/audios/`, prompt y bitácora a `docs/`, visor 3D (`package.json`, `vite.config.js`, `node_modules/`) a `hardware/carcasa3d/`.

### Verificación (simulada en la PC)
Huella 33/33, monedas 32/32, flujo del billete en 5 casos (incluido devolver y tardar en sacarlo), servidor 9/9 (Firebase y broker simulados). Falta probar en las placas.

---

## 6. Pruebas en la Alcancía Ya Ensamblada y Diagnóstico por `COM9` (28-29 nov 2026)

Al montar todos los componentes dentro de la carcasa impresa en 3D y medir directamente en el ESP32 principal por serial (`COM9`), aparecieron **5 diferencias físicas críticas** entre la simulación y el hardware real ensamblado:

### 6.1 Ranura de Billetes (`GPIO 32`, `ADC1`): por qué en la carcasa sube solo `+25 mV a +61 mV` (y no a `2.5 V`)
- **Medición real en la carcasa ensamblada (con promedio de 64 muestras en `ADC(Pin(32))`):**
  - **En reposo (sin billete):** muy estable en **`0.000 V – 0.080 V`** con un ruido medido de apenas **`0.2 mV a 1.1 mV`** (`0.0002 V – 0.0011 V`).
  - **Al meter un billete por la ranura hasta topar con la llanta detenida:** el voltaje solo sube de **`0.000 V → 0.061 V` (`+61 mV`)** o de **`0.075 V → 0.100 V` (`+25 mV`)**.
- **Por qué ocurre físicamente:**
  1. En el armado actual el usuario conectó el LED IR negro del billete con **`100 Ω`** y el fototransistor con **`100 kΩ`** (además de la luz que rebota dentro de `P3`).
  2. Cuando el motor (`L298N`) está apagado esperando detectar el billete, **la llanta de goma frena físicamente la punta del billete justo en la orilla del orificio de `Ø 8 mm` (`z = 66`)**, por lo que antes de que arranque el motor el billete solo sombrea parcialmente el receptor (`+25 mV a +61 mV`).
- **Conflicto con `MARGEN_IR_BILLETE_V = 0.30` (`300 mV`):**
  - Con `margen_min_v = 0.30 V`, el umbral queda en `0.075 + 0.300 = 0.375 V`, y como el billete topando con la llanta solo llega a `0.100 V`, **`ir_billete.activo()` nunca se dispara en el hardware real**.
  - **Solución probada en hardware:** promediando **64 lecturas ADC** (`voltaje()`) y exigiendo **2 lecturas seguidas (`_aciertos >= 2`)**, el ruido en reposo es de solo `~1 mV`, por lo que un **`margen_min_v = 0.012 V` (`+12 mV`, umbral `~0.087 V`)** queda 12 veces por encima del ruido de reposo (`0.075 V`) y detecta el billete (`0.100 V`) al 100 % para arrancar el motor.

### 6.2 Riel de Monedas de 4 Ventanas (`GPIO 13, 14, 26, 33`): por qué `RampaBarreras` descarta monedas rodando
- **Medición real de voltajes en `COM9` (con los 4 sensores ya sin falsos contactos):**
  - `D13 ($1) = 0.04 V – 0.068 V` (`val=0`)
  - `D14 ($2) = 0.01 V – 0.046 V` (`val=0`)
  - `D26 ($5) = 0.01 V – 0.049 V` (`val=0`)
  - `D33 ($10) = 0.07 V – 0.091 V` (`val=0`)
- **Problema físico al rodar monedas reales en `RampaBarreras`:**
  1. En `RampaBarreras`, `MINIMO_MS = (5, 1, 1, 1)` exige que la barrera 0 (`D13`) dure cortada al menos **`5 ms`** (medidos con `time.ticks_ms()`), y además `_cruce()` exige que toda moneda haya creado primero una entrada en `i == 0` (`if candidata is None: print("[MONEDAS] Cruce en la barrera", i, "sin moneda previa: no se cuenta.")`).
  2. En el riel físico real, cuando una moneda pasa **rodando rápido**, el corte del haz dura entre **`0.8 ms y 4.0 ms`**. Si en la barrera 0 (`D13`) el pulso dura `< 5 ms` (o si la moneda brinca/pasa rápido por `D13`), `RampaBarreras` descarta el paso por `D13` y luego rechaza los cruces por `D14`, `D26` y `D33` diciendo *"sin moneda previa: no se cuenta"*.
- **Solución que sí funcionó al 100 % con monedas rodando en el riel físico:**
  - Medir la duración del pulso (`0 -> 1 -> 0`) en **microsegundos (`time.ticks_us()`)**, aceptando cualquier pulso válido entre **`0.8 ms` (`800 µs`) y `600 ms`** en cualquiera de las 4 barreras (`0..3`), guardando la **barrera más alta alcanzada (`max_barrera`)** y clasificando la moneda (`VALORES[max_barrera]`) tras **`420–450 ms` de silencio** una vez que el sensor volvió a `0`.

### 6.3 Servomotor MG90S (`GPIO 2`): sobrecalentamiento de cables, aviso de sobrecarga USB en Windows y corte a `0 mA`
- **Problema físico grave:** Los cables del servomotor MG90S se calentaron hasta empezar a derretirse y Windows mostró la alerta de *"Se sobrepasó la energía del puerto USB"*.
- **Causas y solución aplicada en `ServoSeguro` (`firmware/hal/dispositivos.py`):**
  - Además de revisar la polaridad/aislamiento del cable del servo (`Rojo` centro = `+5 V`, `Café` = `GND`, `Naranja` = `D2`), dejar el pulso PWM activo permanentemente (`pwm.duty(77)` o `pwm.duty(26)`) hace que si el brazo del servo topa con el plástico del cerrojo, el motor quede en *stall* consumiendo `~0.8 A – 1.0 A` continuos.
  - Se modificaron `abrir()` y `cerrar()` en `ServoSeguro` para que después de girar durante **`450 ms`** ejecuten **`self.pwm.duty(0)`**, cortando la corriente del servomotor a **`0 mA` en reposo** (los engranes mantienen trabada la puerta mecánicamente sin consumir energía ni calentarse). Se probó el servo con este cambio y sigue funcionando bien.

### 6.4 3 LEDs Blancos de la Cámara (`GPIO 23`) y Tierra (`GND`) Compartida
- El usuario unió físicamente arriba en la carcasa el cable negativo (`GND`) de los **3 LEDs blancos** con el cable `GND` común de los **4 LEDs IR negros de las monedas**, y bajó el cable positivo (`+`) de los 3 LEDs blancos a la protoboard (conectado a `GPIO 23` para encenderlos con `luz_camara.value(1)` solo cuando pasa un billete, o a `+5 V` con `100 Ω`).
- **Detalle importante:** Si se mueve ese cable `GND` compartido, los 4 sensores de monedas se quedan sin tierra en sus LEDs negros y se van todos a `2.56 V – 3.30 V` (`1`). Además, si los 3 LEDs blancos se quedan encendidos fijos mientras se espera un billete, su luz rebota dentro de `P3` y satura al fototransistor de `D32` en `~0.080 V` (por eso con los LEDs blancos prendidos el billete solo sube de `0.075 V` a `0.100 V`).

### 6.5 Bloqueo de `conectar_mqtt()` y Reinicios por Watchdog (`task_wdt`) cuando Mosquitto está apagado
- **Hallazgo por `COM9`:** En `MicroPython v1.29.0 (ESP-IDF v5.5.2)`, cuando el broker Mosquitto (`192.168.1.12`) está apagado o la IP no responde ARP en la red local, `s.connect((MQTT_BROKER, 1883))` bloquea la pila lwIP durante **`12 a 15 segundos`** ignorando `s.settimeout(3)`, lo que disparaba **`E (47114) task_wdt: Aborting.`** y reiniciaba el ESP32 en bucle cada vez que intentaba reconectar MQTT.
- **Solución aplicada en `firmware/main.py`:**
  1. En `conectar_wifi()`: escanea primero con `wlan.scan()` para no perder 10 s en redes ausentes, y si no hay Wi-Fi **no llama a `machine.reset()`**, sino que arranca en **Modo Autónomo Local** (cuando `client is None`, al meter un billete espera `1.0 s` bajo la cámara y ejecuta `mover_motor("PULL", 2.5, audio_al_terminar=5)` para guardarlo completo en la bóveda).
  2. En `conectar_mqtt()`: usa socket **100 % no bloqueante** (`s.setblocking(False)` + `uselect.poll()` con timeout de `400 ms`) y `machine.WDT(timeout=30000)`.

