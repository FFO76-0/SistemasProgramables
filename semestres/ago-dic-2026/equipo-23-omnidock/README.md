# 🔐 OmniDock

### Alcancía inteligente con clasificador de monedas, validador de billetes por visión artificial y seguridad biométrica

![Estado](https://img.shields.io/badge/estado-completado-brightgreen)
![Semestre](https://img.shields.io/badge/semestre-ago--dic--2026-blue)
![Materia](https://img.shields.io/badge/materia-Sistemas%20Programables-orange)
![Plataforma](https://img.shields.io/badge/plataforma-ESP32%20%7C%20MicroPython-green)
![Version](https://img.shields.io/badge/Version%20Documento-V3.0-green)

> **Semestre:** ago-dic-2026  
> **Materia:** Sistemas Programables — ISC TecNM León  
> **Equipo:** equipo-23-omnidock  

| Nombre | Matrícula | Rol | GitHub |
|--------|-----------|-----|--------|
| Israel Domínguez Zendejas | 23240380 | 🔧 Firmware ESP32 y MQTT | [@IsraelDZ3](https://github.com/IsraelDZ3) |
| Jesús Fernández Olmos | 23240357 | 🧠 Backend Python e IA | [@Jesus-MV056](https://github.com/Jesus-MV056) |
| Emilio Uriel Rocha Manzano | 23240356 | 🔩 Diseño de hardware e Interfaz | [@23240356-Uriel](https://github.com/23240356-Uriel) |

---

## 📑 Contenido

1. [Descripción general](#-descripción-general)
2. [Funcionamiento](#-funcionamiento)
3. [Estructura del repositorio](#-estructura-del-repositorio)
4. [Arquitectura del sistema](#️-arquitectura-del-sistema)
5. [Hardware y Carcasa](#️-hardware-y-carcasa)
6. [Software y firmware](#-software-y-firmware)
7. [Inteligencia artificial](#-inteligencia-artificial)
8. [Interfaz web](#-interfaz-web)
9. [Demostración](#-demostración)
10. [HAL](#-hal--hardware-abstraction-layer)
11. [Esquema Firebase](#-esquema-firebase)
12. [Retos técnicos](#️-retos-técnicos-encontrados)

---

## 📌 Descripción General

**OmniDock** es una alcancía inteligente pensada para **personas con discapacidad visual, adultos mayores y pequeños comerciantes**, quienes tienen dificultad para identificar billetes y monedas por sí mismos y se exponen a fraudes o al llamado "robo hormiga". El sistema recibe el dinero, **valida los billetes con una cámara y un algoritmo de visión artificial, clasifica mecánicamente las monedas, anuncia cada ingreso en voz alta** y resguarda todo tras una puerta que **solo se abre con la huella del dueño**.

A diferencia de una alcancía común o de un lector de billetes aislado, OmniDock integra en un solo dispositivo **validación, conteo, audio y custodia biométrica**, y permite a un familiar de apoyo **consultar el saldo (gráfica en tiempo real) y bloquear el sistema de forma remota** desde un Dashboard IoT, todo con componentes accesibles y de bajo costo.

---

## ⚙️ Funcionamiento

```text
 ① Inserta        ② Procesa         ③ Clasifica        ④ Valida        ⑤ Asegura        ⑥ Retiro
   dinero   ──▶     el ingreso  ──▶   e identifica ──▶   por voz   ──▶  e incrementa ──▶  seguro
```

| Paso | Etapa | Qué sucede |
|:----:|-------|-----------|
| 1 | **Inserta dinero** | El usuario coloca un billete o una moneda en su ranura correspondiente. |
| 2 | **Procesa el ingreso** | Una barrera infrarroja de 5 mm detecta el billete en la ranura y activa el motorreductor que lo arrastra (las monedas ruedan por un riel con una ventana para cada moneda y 4 barreras IR entre ellas). |
| 3 | **Clasifica e identifica** | La **ESP32-CAM S3** fotografía el billete y el servidor de IA lo analiza; las monedas se miden por la altura de los haces IR que cortan en el riel (**$1, $2, $5 y $10**). |
| 4 | **Valida por voz** | El **DFPlayer Mini** anuncia el resultado: _"Billete de cincuenta pesos aceptado"_ / _"Moneda de diez pesos"_. Si el billete es rechazado, el motor gira en reversa, lo devuelve y el sistema avisa _"Billete no reconocido"_. |
| 5 | **Asegura e incrementa** | Se suma al saldo total y los datos se sincronizan en tiempo real con Firebase RTDB. |
| 6 | **Retiro seguro** | El dueño coloca su huella en el **AS608**; si es válida, el servomotor libera el seguro. El **reed switch MC-38** vigila en todo momento si la puerta se fuerza sin autorización y envía alertas al Dashboard web. |

---

## 🗂️ Estructura del Repositorio

Cumpliendo estrictamente con la rúbrica del proyecto final:

```text
equipo-23-omnidock/
├── firmware/
│   ├── main.py            ← Programa de la ESP32 principal (se sube como main.py)
│   ├── config.example.py  ← Plantilla de credenciales Wi-Fi/MQTT (copiar a config.py)
│   ├── hal/               ← Abstracción de hardware (dispositivos.py)
│   ├── cam/               ← Programa de la ESP32-S3 CAM (cam_s3.py, se sube como main.py)
│   ├── pruebas/           ← Pruebas por componente para Thonny (prueba1 a prueba8)
│   └── audios/            ← generar_audios.py y los MP3 de la microSD
├── servidor/
│   ├── mqtt_bridge.py     ← Puente Mosquitto-Firebase, IA de billetes y saldo
│   ├── requirements.txt   ← Dependencias pip
│   ├── ia/                ← Red de billetes (red_billetes.py, clasificador.py, calibrar.py, modelo/)
│   └── mosquitto/         ← Configuración del broker
├── firebase/
│   ├── reglas.json        ← Reglas de seguridad RTDB
│   └── esquema.md         ← Documentación de colecciones
├── hardware/
│   ├── README.md          ← Descripción de conexiones
│   ├── InstruccionesArmado.md
│   ├── GuiaConexion.md    ← Conexión paso a paso y qué medir con el multímetro
│   ├── esquematico.png    ← Diagrama de circuito
│   └── carcasa3d/         ← Diseño 3D, STL para imprimir (stl/) y visor 3D
├── interfaz/
│   ├── index.html         ← Dashboard IoT con Chart.js
│   └── README.md          ← Documentación frontend
├── media/                 ← Diagrama de conexiones 2D, armado 3D y fotos del prototipo
├── docs/
│   └── HAL.md             ← Mapeo de pines hardware
└── README.md              ← Este documento
```

---

## 🏗️ Arquitectura del Sistema

El sistema utiliza un **Broker Mosquitto Local** (PC del equipo) para máxima velocidad y privacidad en la transmisión de imágenes y telemetría, prescindiendo de brokers públicos.

| Capa | Responsabilidad |
|------|-----------------|
| **1. Percepción (Edge)** | Clasificación de monedas por ventanas con 4 barreras IR entre ellas y detección/captura de billetes (5.ª barrera IR de 5 mm + ESP32-CAM S3). Autenticación biométrica (AS608) y monitoreo magnético (MC-38). Publicación MQTT vía MicroPython. |
| **2. Control (Servidor)**| Recepción MQTT, procesamiento de imagen con `OpenCV` + `BankNote-Net (ONNX)` + red neuronal en `NumPy` para clasificación de billetes. Generación de comandos hacia actuadores. |
| **3. Telemetría (Nube)** | El servidor escribe el historial en `Firebase RTDB`. El dashboard web lee vía WebSockets para mostrar gráficas y alertas en tiempo real. |

### Tópicos MQTT (Broker Mosquitto Local)

| Tópico | Dirección | Descripción | Estado |
|--------|-----------|-------------|--------|
| `omnidock/sensor/moneda` | ESP32 → Broker | Moneda detectada en la rampa ($1, $2, $5, $10) | ✅ Implementado |
| `omnidock/sensor/billete_in`| ESP32 → Broker | Presencia de billete en ranura de entrada | ✅ Implementado |
| `omnidock/sensor/huella` | ESP32 → Broker | Usuario identificado (ID) por el lector AS608 | ✅ Implementado |
| `omnidock/sensor/puerta` | ESP32 → Broker | Estado físico de la puerta (Reed Switch MC-38) | ✅ Implementado |
| `omnidock/cam/frame` | CAM → Broker | Fotograma del billete codificado en Base64 JPEG | ✅ Implementado |
| `omnidock/actuador/puerta/cmd`| Broker → ESP32 | Abrir/cerrar seguro del servomotor MG90S | ✅ Implementado |
| `omnidock/actuador/motor/cmd` | Broker → ESP32 | Avanzar, expulsar o detener el motor de billetes | ✅ Implementado |
| `omnidock/actuador/audio/cmd` | Broker → ESP32 | Pista MP3 a reproducir en el DFPlayer Mini | ✅ Implementado |
| `omnidock/servidor/saldo` | Servidor → Interfaz| Resumen JSON de saldo, desglose e historial | ✅ Implementado |

---

## 🛠️ Hardware y Carcasa

*Se incluye el desarrollo de una carcasa cerrada funcional en MDF, garantizando que el protoboard y el cableado interno no sean visibles al exterior.*

| # | Componente | Tipo | Cantidad | Costo MXN |
|---|-----------|------|----------|-----------|
| 1 | ESP32 DevKit V1 | Microcontrolador | 1 | $130 |
| 2 | Freenove ESP32-S3 WROOM CAM (GC0308) | Cámara | 1 | $330 |
| 3 | Barrera IR 5 mm (par LED IR 940 nm + fototransistor + 100 Ω / 100 kΩ) | Sensor | 5 pares | $75 |
| 4 | Lector de huella óptico AS608 | Sensor estrella | 1 | $290 |
| 5 | Sensor magnético Reed Switch MC-38 | Sensor | 1 | $50 |
| 6 | Servomotor MG90S | Actuador | 1 | $68 |
| 7 | Motorreductor DC 1:48 + llanta | Actuador | 1 | $70 |
| 8 | Módulo puente H L298N | Driver PWM | 1 | $82 |
| 9 | Reproductor MP3 DFPlayer Mini | Actuador audio | 1 | $63 |
| 10 | Altavoz pequeño 8 Ω, 3 W | Actuador audio | 1 | $45 |
| 11 | Tarjeta microSD 8 GB | Almacenamiento | 1 | $85 |
| 12 | Módulo de fuente MB102 | Energía | 1 | $135 |
| 13 | Fuente / eliminador de corriente | Energía | 1 | $140 |
| 14 | Protoboard de 830 puntos | Conectividad | 2 | $150 |
| 15 | Cables Dupont surtidos | Conectividad | 1 paquete | $55 |
| 16 | Rollo de filamento PLA negro 1 kg (carcasa impresa en 3D) | Carcasa | 1 rollo | $280 |
| 17 | Tornillería M3 (30 M3×10 + 1 M3×50) | Carcasa | 1 juego | $45 |
| **Total** | | | | **$2,093 MXN** |

### Cumplimiento de requisitos de la materia

| Requisito | Cumplimiento |
|-----------|--------------|
| Mínimo 3 sensores | ✅ Barreras infrarrojas de 5 mm LED IR + fototransistor (×5: 4 en riel de monedas y 1 en ranura de billetes), lector de huella AS608, reed switch MC-38 |
| Mínimo 3 actuadores reales | ✅ Servomotor MG90S, motorreductor DC con puente H L298N, DFPlayer Mini + altavoz |
| Cámara | ✅ ESP32-S3 CAM |
| Componente estrella (no convencional)| ✅ Lector de huella dactilar óptico AS608 |

### Diagrama de conexiones

El esquemático completo se encuentra exportado dentro de la carpeta `hardware/`.

![Diagrama de conexiones](hardware/esquematico.png)

![Armado dentro de la carcasa](media/armado_3D_carcasa.png)

Conexión paso a paso y valores a medir: [`hardware/GuiaConexion.md`](hardware/GuiaConexion.md).

---

## 💻 Software y Firmware

**1. Requisitos del servidor Python:**
```bash
pip install -r servidor/requirements.txt
```

**2. Cargar el firmware en la ESP32 y ESP32-CAM S3:**
Crear el archivo `firmware/config.py` (basado en `config.example.py`) con la red WiFi local y la IP del Broker Mosquitto. Cargar `main.py`, `config.py` y la carpeta `hal/` con `dispositivos.py` en la ESP32 principal; y `cam_s3.py` (como main.py) junto a `config.py` en la ESP32-CAM S3.

**3. Ejecutar el servidor puente (IA + Firebase):**
```bash
cd servidor
python mqtt_bridge.py
```

**4. Abrir la interfaz web:**
Abrir el archivo `interfaz/index.html` en el navegador e ingresar la dirección `ws://[TU_IP]:8884` para conectar el dashboard mediante WebSockets.

---

## 🧠 Inteligencia Artificial

- **Modelo y procesamiento:** Visión artificial implementada con **OpenCV (`cv2`) y `NumPy`** mediante análisis de perfil cromático en el espacio de color **HSV** (Matiz, Saturación y Valor) alojado en `servidor/ia/clasificador.py`.
- **Qué detecta:** Analiza el fotograma enviado por la ESP32-CAM S3. Extrae la región central de interés (ROI), filtra los píxeles sin color real (S>28, V>40) y calcula el matiz dominante (`median`) para identificar la denominación del billete mexicano de la familia G (**$20, $50, $100, $200 y $500 MXN**).
- **Cómo toma decisiones:**
  - **Billete válido:** Si el matiz empata y el ratio de color es suficientemente alto (>12% de confianza), publica el comando `PULL` hacia el puente H para tragar el billete, reproduce la confirmación por voz y sincroniza el evento en Firebase.
  - **Billete rechazado:** Si la confianza es baja o es un papel en blanco, publica el comando `REJECT` para girar el motor en reversa, lo expulsa y reproduce la alerta de seguridad.

---

## 🖥️ Interfaz Web

Dashboard de **alto contraste y lectura sencilla** ubicado en `interfaz/index.html`, diseñado para el monitoreo completo del sistema.

| Elemento | Descripción |
|----------|-------------|
| 💰 Saldo total | Monto acumulado actualizado en tiempo real vía WebSockets |
| 📈 Gráfica Histórica | Trazado Chart.js con la evolución de ingresos monetarios |
| 💵 Desglose | Conteo individual de monedas y billetes ingresados |
| 🚪 Estado de la puerta | Indicador visual (Segura / Alerta apertura) en sincronía con el MC-38 |
| 🔴 Control remoto | Botones para liberar o bloquear el seguro biométrico a distancia y registrar nuevas huellas dactilares |
| 📅 Historial y Alertas | Bitácora en vivo que marca en rojo intenso cualquier evento de seguridad (rechazos biométricos o billetes falsos) |

---

## 🎥 Demostración

**Video de demostración (YouTube):** [▶️ Canal Oficial OmniDock](https://youtube.com/@omnidock_sistemasprogramables?si=SbqNf1KXrRyeVOAZ)

### Fotos del prototipo final

| Vista frontal | Evidencia del Circuito |
|--------------|------------------------|
| ![frontal](media/prototipo-frontal.jpg) | ![circuito](media/circuito.jpg) |

---

## 📋 HAL — Hardware Abstraction Layer

Documento completo: [`docs/HAL.md`](docs/HAL.md).

| Componente | Pin ESP32 | E/S | Tópico MQTT | Formato |
|-----------|-----------|-----|-------------|---------|
| Barrera IR 0 Monedas — Presencia (5.0 mm) | GPIO 13 | Entrada (3.3 V, 100 kΩ pull-up) | `omnidock/sensor/moneda` | JSON `{"valor": 1\|2\|5\|10}` |
| Barrera IR 1 Monedas — $2+ (21.85 mm) | GPIO 14 | Entrada (3.3 V, 100 kΩ pull-up) | `omnidock/sensor/moneda` | JSON `{"valor": 2\|5\|10}` |
| Barrera IR 2 Monedas — $5+ (24.1 mm) | GPIO 26 | Entrada (3.3 V, 100 kΩ pull-up) | `omnidock/sensor/moneda` | JSON `{"valor": 5\|10}` |
| Barrera IR 3 Monedas — $10 (26.6 mm) | GPIO 33 | Entrada (3.3 V, 100 kΩ pull-up) | `omnidock/sensor/moneda` | JSON `{"valor": 10}` |
| Barrera IR Ranura Billete (5 mm) | GPIO 32 | Entrada (3.3 V, 100 kΩ pull-up) | `omnidock/sensor/billete_in` | JSON `{"detectado": 1}` |
| Reed Switch Puerta (MC-38)| GPIO 15 | Entrada (3.3 V) | `omnidock/sensor/puerta` | JSON `{"abierta": bool}` |
| Lector Huella AS608 | **GPIO 5 / 4** | UART2 (3.3 V) | `omnidock/sensor/huella` | JSON `{"id": int, "acceso": true}` |
| Servomotor Seguro (MG90S) | GPIO 2 | PWM (5.0 V) | `omnidock/actuador/puerta/cmd`| Texto `"OPEN"` / `"CLOSE"` |
| L298N (Motor DC Billetes) | 18, 19, 21 | PWM (5.0 V) | `omnidock/actuador/motor/cmd` | Texto `"PULL"` / `"REJECT"` |
| DFPlayer Mini (Audio MP3) | GPIO 27 / 25| UART1 (5.0 V) | `omnidock/actuador/audio/cmd` | JSON `{"pista": int}` |
| Cámara ESP32-CAM S3 | WiFi / Serial| Salida (5.0 V) | `omnidock/cam/frame` | JSON `{"imagen": "base64"}` |

---

## 🔥 Esquema Firebase

La base de datos se estructuró exactamente en tres colecciones principales dentro de Firebase RTDB para cumplir con los lineamientos de integración de la materia. (Detalles en `firebase/esquema.md`).

```text
/omnidock/
  /lecturas/{timestamp}/
      sensor: "rampa_monedas" | "as608" | "mc38"
      valor/estado: [datos del evento]
  /eventos_ia/{timestamp}/
      deteccion: "billete_100_mxn" | "rechazado"
      confianza: 0.88
  /estado_actual/
      saldo_total: 670
      puerta_abierta: false
      monedas: {...}
      billetes: {...}
```

---

## ⚠️ Retos técnicos encontrados

1. **Caída de voltaje en alimentación:** Alimentar los motores y el ESP32 con 5V de entrada en el regulador MB102 provocaba reinicios por caída de tensión; se solucionó utilizando un eliminador de 9V a 2A para garantizar 5V estables en el riel de potencia.
2. **Pines UART en placa de 30 pines:** El diseño teórico utilizaba los GPIO 16 y 17 para el lector biométrico AS608, pero la tarjeta de desarrollo física de 30 pines no los exponía. Se solucionó reasignando el bus UART2 por software a los pines 5 y 4.
3. **Rebote en sensores infrarrojos:** La caída libre de las monedas por la rampa de MDF generaba lecturas múltiples al pasar por los sensores FC-51; se implementó un filtro *debounce* por software de 250 ms utilizando `time.ticks_ms()`.
4. **Bloqueo Wi-Fi interno (`OSError`):** El ESP32 se bloqueaba frecuentemente al hacer reinicios suaves en Thonny o reconexiones. Se mitigó implementando una rutina en `main.py` que apaga y enciende la interfaz WLAN (`wlan.active(False)`) para limpiar el estado interno antes de conectar al broker.