# 📋 Hardware Abstraction Layer (HAL)
**Proyecto:** OmniDock — Alcancía Inteligente

Esta tabla documenta la asignación definitiva de pines del microcontrolador (ESP32 DevKit V1), niveles lógicos, distribución de energía y los tópicos MQTT correspondientes para la capa de abstracción de hardware, cumpliendo con la rúbrica de integración del Sprint 1 al 4.

## Mapa de Pines y Tópicos MQTT (Nodo Principal ESP32)

| # | Componente | Tipo | Pin ESP32 | Nivel Lógico | Tópico Publicación (TX) | Tópico Suscripción (RX) | Unidad / Formato |
|---|------------|------|-----------|--------------|-------------------------|-------------------------|------------------|
| 1 | Barrera IR 0 Monedas — Presencia (5.0 mm) | Sensor (LED IR + fototransistor 5 mm) | GPIO 13 | Entrada 3.3V (`0` libre, `1` cortado) | `omnidock/sensor/moneda` | — | JSON `{"valor": 1\|2\|5\|10}` |
| 2 | Barrera IR 1 Monedas — $2+ (21.85 mm) | Sensor (LED IR + fototransistor 5 mm) | GPIO 14 | Entrada 3.3V (`0` libre, `1` cortado) | `omnidock/sensor/moneda` | — | JSON `{"valor": 2\|5\|10}` |
| 3 | Barrera IR 2 Monedas — $5+ (24.1 mm) | Sensor (LED IR + fototransistor 5 mm) | GPIO 26 | Entrada 3.3V (`0` libre, `1` cortado) | `omnidock/sensor/moneda` | — | JSON `{"valor": 5\|10}` |
| 4 | Barrera IR 3 Monedas — $10 (26.6 mm) | Sensor (LED IR + fototransistor 5 mm) | GPIO 33 | Entrada 3.3V (`0` libre, `1` cortado) | `omnidock/sensor/moneda` | — | JSON `{"valor": 10}`|
| 5 | Barrera IR Ranura Billete | Sensor (LED IR + fototransistor 5 mm) | GPIO 32 | Entrada 3.3V (`0` libre, `1` cortado) | `omnidock/sensor/billete_in` | — | JSON `{"detectado": 1}` |
| 6 | Lector Huella AS608 | Sensor | GPIO 5 / 4 | UART2 3.3V | `omnidock/sensor/huella` | `omnidock/actuador/huella/cmd` | JSON `{"id": int}` |
| 7 | Reed Switch (MC-38) | Sensor | GPIO 15 | Entrada 3.3V | `omnidock/sensor/puerta` | — | JSON `{"abierta": bool}` |
| 8 | Servomotor MG90S | Actuador| GPIO 2 | PWM 5.0V | — | `omnidock/actuador/puerta/cmd` | String `OPEN`/`CLOSE` |
| 9 | L298N (Motor DC) | Actuador| 18, 19, 21 | PWM 3.3V | — | `omnidock/actuador/motor/cmd` | String `PULL`/`REJECT`/`STEP`/`HOLD` |
| 10| DFPlayer Mini | Actuador| GPIO 27 / 25| UART1 5.0V | — | `omnidock/actuador/audio/cmd` | JSON `{"pista": int}` |
| 11| Cámara ESP32-CAM S3 | Cámara | Wi-Fi | IP Local | `omnidock/cam/frame` | — | String (Base64 RGB565/JPEG) |

## Distribución de Energía y Circuito Físico

* **Alimentación de 5V (Potencia):** Alimenta el pin VIN/5V del ESP32 DevKit V1 principal, pin 5V de la ESP32-CAM S3, pin VCC del módulo DFPlayer Mini (con capacitor de 470–1000 µF entre VCC y GND), el cable rojo de potencia del Servomotor MG90S y la entrada **12V/VCC del driver puente H L298N** (dejando libre y sin conectar el pin de salida de 5V del propio L298N).
* **Riel de 3.3V (Desde el pin 3V3 del ESP32 o MB102 en 3.3V):** Alimenta las **5 barreras infrarrojas de 5 mm** (las **4 de monedas** usan **100 Ω** en el LED IR negro y **100 kΩ** en el fototransistor transparente, dando `~0.02 V` libre y `~2.81 V` con moneda; la **5.ª de billetes en GPIO 32** usa **1 kΩ** en el LED IR negro y **10 kΩ** en el fototransistor transparente para no atravesar el papel, dando `~1.77 V` libre y `~2.84 V` con billete con umbral ADC en `2.30 V`) y el pin `V` del lector de huellas biométrico AS608. Esta configuración protege las entradas GPIO del microcontrolador, que operan estrictamente a 3.3V.
* **Tierra Común (Línea Azul GND Protoboard):** Unifica absolutamente todos los pines GND (fuente de poder, ambas placas ESP32, driver L298N, las 5 barreras IR, AS608, MC-38, DFPlayer y servomotor) para evitar ruido eléctrico, inestabilidad y errores de comunicación UART.