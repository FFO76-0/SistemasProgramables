# Guía de conexión eléctrica de OmniDock (armado desde cero)

> **Proyecto:** OmniDock — Alcancía Inteligente  
> **Archivo:** `GuiaConexion.md`  
> **Objetivo:** Conexión eléctrica etapa por etapa y valores que debe marcar el multímetro.  
> **Equipo:** Israel Domínguez Zendejas (23240380), Jesús Fernández Olmos (23240357), Emilio Uriel Rocha Manzano (23240356)  
> **Materia:** Sistemas Programables — ISC TecNM León · **Semestre:** ago-dic-2026

Arma **una etapa a la vez**. Al terminar cada etapa mide lo que dice su tabla y **no pases a la siguiente** hasta que todo quede en rango. Si algo falla, sabrás que está en lo último que conectaste.

## Antes de empezar

**Multímetro**
- **Voltaje:** perilla en V⎓ (DC), escala 20 V. Punta negra a GND y punta roja al punto que se mide.
- **Continuidad (pitido):** solo con **todo desconectado**. Sirve para revisar cables, puentes y cortos.
- **Resistencia (Ω):** solo sin corriente.

**Reglas de cableado (de aquí venían los falsos contactos)**
1. **Suelda** los cables a las patitas de los sensores y LED y cúbrelos con termofil. No uses Dupont hembra directo en las patas, porque se aflojan. En la protoboard usa cable rígido o pines macho.
2. **Colores fijos:**
   - Rojo = 5 V.
   - Naranja o amarillo = 3.3 V.
   - Negro = GND.
   - Otros colores = señales.
3. **Etiqueta** cada cable con cinta (D13, D14…).
4. **Rieles de la protoboard:**
   - Riel de arriba = **5 V / GND**.
   - Riel de abajo = **3.3 V / GND**.
   - Nunca mezcles 5 V y 3.3 V en el mismo riel.
   - Si el riel está partido a la mitad (la línea roja se corta), **puentéalo**.
5. **Nunca** conectes 5 V a un GPIO. Las ESP32 son de 3.3 V.
6. Conecta y desconecta todo **sin corriente**.

## Mapa de pines (ESP32 principal)

| GPIO | Componente | Notas |
|---|---|---|
| 13 | Barrera 0 de monedas (antes de la ventana de $1) | receptor con 100 kΩ a 3.3 V |
| 14 | Barrera 1 ($1 → $2) | igual |
| 26 | Barrera 2 ($2 → $5) | igual |
| 33 | Barrera 3 ($5 → $10) | igual |
| 32 | Barrera de la ranura de billetes (ADC) | receptor con 10 kΩ y 100 nF |
| 23 | Patas negativas de los 3 LED blancos | prenden con 0; 220 Ω por LED desde 5 V |
| 18 / 19 | L298N IN1 / IN2 | |
| 21 | L298N ENA | **quita el jumper de ENA** |
| 2 | Señal del servo MG90S (naranja) | |
| 15 | Reed switch de la puerta | otro lado a GND (usa el pull-up interno) |
| 5 → | RX del AS608 | TX de la ESP32 |
| 4 ← | TX del AS608 | RX de la ESP32 |
| 27 → | RX del DFPlayer (pin 2) **a través de 1 kΩ** | |
| 25 ← | TX del DFPlayer (pin 3) | |

La ESP32-S3 CAM no lleva cables de señal; solo necesita alimentación (5 V y GND).

---

## Etapa 1 · Fuentes y rieles

La alcancía usa **dos fuentes**. Sus **GND se unen**; sus **+5 V nunca**.

| Fuente | Alimenta |
|---|---|
| **Cargador de 5 V / 3 A** (USB-A pelado: rojo a +, negro a GND; verde y blanco aislados) | Riel de 5 V: L298N y motor, servo, LED blancos, DFPlayer y la **ESP32 principal por VIN**. El riel de 3.3 V sale del pin 3V3 de la ESP32. |
| **Eliminador de 9 V con la MB102** (jumper en 5 V) | **Solo la ESP32-S3 CAM** (etapa 11). |

La cámara consume mucho al encender el Wi-Fi y la cámara a la vez; si comparte fuente con el motor o el servo, el voltaje cae y se reinicia sin llegar a conectarse.

Lleva el cargador a una clema (bornera) y de ahí dos cables gruesos al riel de 5 V / GND.

| Qué medir | Cómo | Correcto |
|---|---|---|
| Cortos | Sin corriente, continuidad entre 5 V y GND del riel | **No debe pitar.** Por el capacitor puede marcar un instante y luego subir. |
| Riel partido | Continuidad de una punta del riel a la otra | Debe pitar |
| Voltaje del cargador | Con corriente, entre 5 V y GND en la **punta lejana** del riel | **4.9 – 5.25 V** |

## Etapa 2 · ESP32 principal y riel de 3.3 V

- Pon la ESP32 en la protoboard y une su **GND** al GND del riel.
- Su pin **VIN** va al riel de 5 V con un cable **corto y grueso**, y pon **2 capacitores de 100 µF** entre VIN y GND, pegados a la placa.
- Su pin **3V3** va al riel de 3.3 V. Su regulador alimenta los 5 LED IR, los receptores y la huella (≈ 250 mA en total). Ninguna otra fuente va a ese riel.
- **Mientras pruebas con USB**, deja **desconectado** el cable del pin **VIN**. Así no mezclas el USB de la laptop con el cargador.
- En el riel de 3.3 V pon un capacitor de **100 µF**, junto al lector de huella.

| Qué medir | Correcto |
|---|---|
| 3V3 a GND, en la punta lejana del riel | **3.25 – 3.35 V** |
| VIN a GND con el motor girando | **mayor de 4.8 V** (si baja, la ESP32 se reinicia y los LED blancos parpadean) |
| GND de la ESP32 a GND del riel de 5 V | continuidad (pita) |

## Etapa 3 · Las 4 barreras de monedas (una por una)

Para cada barrera:
- **LED negro (emisor):** 3.3 V → 100 Ω → pata larga (ánodo). La pata corta (cátodo) va a GND.
- **Receptor transparente:** la pata corta (colector) va al GPIO **y** a 100 kΩ hacia 3.3 V. La pata larga (emisor) va a GND.

Si tu receptor viene marcado al revés, se nota en la medición: se queda siempre en ~3.3 V.

**Capacitores en estos GPIO:** no pongas ninguno, o máximo **1 nF (código 102)**. Una moneda rodando corta el haz solo **0.8 – 4 ms**, y un capacitor de 10 nF con el pull-up de 100 kΩ tarda ~1 ms en subir, así que se come esos pulsos.

**El GND de los LED IR va en su propio cable hasta el riel.** No lo compartas con los LED blancos: si ese empalme se mueve, las 4 barreras se van a 1 al mismo tiempo.

| Qué medir | Cómo | Correcto |
|---|---|---|
| ¿Prende el LED IR? | Míralo con la **cámara frontal del celular** | Se ve un puntito morado |
| Corriente del LED | Voltaje entre las dos patas de su resistencia de 100 Ω | **1.8 – 2.2 V** (≈ 20 mA). 0 V = LED al revés o abierto. |
| Haz libre | GPIO (D13, D14, D26 o D33) a GND | **menor de 0.3 V** |
| Haz cortado (moneda o dedo en la ventana) | igual | **mayor de 2.5 V** |
| Falso contacto | Con la punta en el GPIO, **mueve los cables** | El valor no debe brincar |

Si siempre marca ~3.3 V: el receptor está al revés, el LED no apunta o el LED no prende. Si siempre marca 0 V: el GPIO está en corto a GND, o entra luz del cuarto. Tapa la rampa para comprobarlo.

## Etapa 4 · Barrera de la ranura de billetes (GPIO 32)

El papel deja pasar parte del infrarrojo. Con el pull-up de 100 kΩ el receptor seguía saturado aunque hubiera billete, y el voltaje solo subía 0.15 V. Con **10 kΩ** el receptor necesita más luz para bajar el voltaje, así que el billete sí se nota: sube **1.9 V**.

- **LED negro:** 3.3 V → **100 Ω** → LED → GND.
- **Receptor:** GPIO 32 → **10 kΩ** a 3.3 V. Emisor a GND.
- Capacitor de **100 nF (104)** del GPIO 32 a GND. Los billetes son lentos, así que aquí sí conviene.
- Opcional: un **tubito negro** (termofil o cinta) alrededor del receptor, para que solo le llegue la luz de su LED.

| Qué medir (D32 a GND) | Correcto (medido en la alcancía) |
|---|---|
| Sin billete | **≈ 1.4 V** (1.2 – 1.5 V según la luz del lugar) |
| Billete metido hasta topar con la llanta | **≈ 2.4 V** |
| Sin billete y con los LED blancos prendidos | casi igual que sin billete (cambia ~10 mV) |

El programa mide el reposo al arrancar y pone el umbral **0.50 V** arriba (`MARGEN_IR_BILLETE_V` en `config.py`), unos 1.9 V: a la mitad entre vacío y con billete. Para revisarlo usa `firmware/pruebas/prueba4_billete.py`. **No arranques la placa con un billete en la ranura**: tomaría ese voltaje como reposo.

## Etapa 5 · LED blancos de la cámara (GPIO 23)

Los 3 LED se prenden solo cuando hay un billete, para la foto. En esta alcancía se controlan **por el lado negativo**:
- Cada LED: **5 V → 220 Ω → pata larga**.
- Las 3 **patas cortas juntas → GPIO 23**.
- Prenden con el pin en **0** y se apagan con **1**. Por eso `config.py` tiene `LUZ_ENCENDIDA_EN_BAJO = True`.
- Su cable negativo va **aparte**: no lo unas al GND de los LED IR de las monedas.
- Con 220 Ω cada LED toma unos 8 mA (≈ 25 mA en total, dentro de lo que aguanta el pin). No uses resistencias más chicas.

**Si ya uniste los 3 positivos en un cable y los 3 negativos en otro:** usa **una sola resistencia de 100 Ω** entre el riel de 5 V y el cable de los positivos, y el cable de los negativos al GPIO 23. Pasan ≈ 18 mA en total (≈ 6 mA por LED). Si solo tienes de 220 Ω, pon dos en paralelo (110 Ω). En esa resistencia, con los LED prendidos, deben medirse 1.6 – 1.9 V.

Difumina los LED con papel y no los apuntes directo a la cámara: el reflejo quema el centro de la foto.

Si prefieres más luz, se puede usar un transistor NPN (GPIO 23 → 1 kΩ → base, emisor a GND, patas cortas al colector, 100 Ω por LED). En ese caso los LED prenden con 1: cambia `LUZ_ENCENDIDA_EN_BAJO` a `False`.

| Qué medir | Cómo | Correcto |
|---|---|---|
| Prenden y apagan | `firmware/pruebas/prueba2_luz_blanca.py` | 5 veces prendidos 2 s y apagados 2 s |
| Corriente por LED | Voltaje en cada resistencia de 220 Ω, prendidos | **1.6 – 1.9 V** |
| Apagados | Voltaje en cada resistencia de 220 Ω | ≈ 0 V |

## Etapa 6 · Motor TT con L298N

- **Quita el jumper de "12V/5V-EN"** (el regulador). Si lo dejas, con 5 V de entrada la lógica queda en ~3 V.
- Terminal **+12V** (alimentación del motor) → 5 V del riel. Terminal **GND** → GND común. Terminal **+5V** → 5 V del riel (alimenta la lógica).
- **Quita el jumper de ENA**. ENA → GPIO 21, IN1 → 18, IN2 → 19. Motor en OUT1 / OUT2.
- Pon **2 capacitores de 100 µF** entre +12V y GND, pegados al L298N: absorben el arranque del motor.
- Al motor no le pongas electrolítico. Si mete ruido, suelda un cerámico de 100 nF entre sus dos terminales.

| Qué medir | Correcto |
|---|---|
| Terminal +5V del L298N a GND | 4.9 – 5.2 V |
| OUT1 a OUT2, en reposo | 0 V |
| OUT1 a OUT2, girando (lo probamos con código) | ≈ 3 – 3.5 V (el L298N se come ~1.5–2 V; es normal) |

## Etapa 7 · Servo MG90S del seguro (GPIO 2)

**El servo se alimenta del riel de 5 V del cargador, nunca del USB ni del pin 5V de la ESP32.** Ahí se calentaron los cables y Windows mostró el aviso de sobrecarga del USB.
- Café = GND, rojo (al centro) = 5 V, naranja = GPIO 2.
- Pon **2 capacitores de 100 µF** junto al conector del servo, entre 5 V y GND.
- El código ya corta el pulso a los 450 ms (`duty(0)`), así que el servo no se queda forzando.

| Qué medir | Correcto |
|---|---|
| Sin corriente: rojo a café, en continuidad | **No debe pitar** |
| Con corriente: rojo a café en el conector | 4.9 – 5.2 V |
| Mientras gira | no baja de 4.6 V |
| Al tocarlo después de 1 min trabado | frío |

Antes de conectar el servo, revisa que el brazo no tope con el cerrojo en ninguna de las dos posiciones.

## Etapa 8 · Reed switch de la puerta (GPIO 15)

Una pata del reed va al GPIO 15 y la otra a GND. No lleva resistencia, porque el código activa el pull-up interno.

| Qué medir | Correcto |
|---|---|
| Sin corriente, continuidad en el reed con el imán cerca | pita |
| Sin corriente, continuidad en el reed con el imán lejos | no pita |
| Con corriente, GPIO 15 a GND, puerta cerrada | ≈ 0 V |
| Con corriente, GPIO 15 a GND, puerta abierta | ≈ 3.3 V |

## Etapa 9 · Lector de huella AS608

- **V+ → 3.3 V** (no 5 V).
- TX del lector → GPIO 4.
- RX del lector → GPIO 5.
- GND → GND.

| Qué medir | Correcto |
|---|---|
| V+ a GND en el conector del lector | 3.25 – 3.35 V |
| GPIO 4 a GND en reposo (TX del lector) | ≈ 3.3 V |

Limpia el cristal con un paño seco. Con el cristal sucio el lector contesta "no hay dedo".

## Etapa 10 · DFPlayer Mini y bocina

| Pin del DFPlayer | Va a |
|---|---|
| 1 VCC | 5 V del riel, con **100 µF** pegado entre VCC y GND |
| 2 RX | **1 kΩ** → GPIO 27 |
| 3 TX | GPIO 25 |
| 6 SPK1 | bocina |
| 7 GND | GND |
| 8 SPK2 | bocina |

**La bocina va entre los pines 6 y 8. Ninguno de sus cables toca GND.** La microSD lleva la carpeta `mp3/` con los archivos `0001.mp3` a `0013.mp3`.

| Qué medir | Correcto |
|---|---|
| VCC a GND | 4.9 – 5.2 V |
| Sin corriente, resistencia de pin 6 a pin 8 | ≈ 4 – 8 Ω (la bocina) |
| Sin corriente, continuidad del pin 6 o del 8 a GND | **no debe pitar** |

Si suena un zumbido, pon un segundo 100 µF en VCC-GND.

## Etapa 11 · ESP32-S3 CAM

- Se alimenta **sola**, de la **MB102** (eliminador de 9 V, jumper en 5 V): salida de 5 V al pin **5V** de la cámara y GND a su **GND**. Un cable de ese GND al GND común.
- **3 capacitores de 100 µF** entre 5V y GND, pegados a la placa.
- **Sin tarjeta SD**: el código no la usa y su consumo provocaba reinicios al arrancar.
- Para tomar fotos o entrenar puede ir por el USB de la laptop.
- Si su LED prende pero no aparece en la red, le falta voltaje: se reinicia al encender la cámara. Mide 5V a GND mientras arranca.

| Qué medir | Correcto |
|---|---|
| 5V a GND en la placa, mientras arranca | 4.8 – 5.2 V |
| 3V3 a GND en la placa | 3.25 – 3.35 V |

## Capacitores de 100 µF (11 en total)

| Dónde | Cuántos |
|---|---|
| ESP32-S3 CAM (5V–GND) | 3 |
| ESP32 principal (VIN–GND) | 2 |
| Servo | 2 |
| L298N (+12V–GND) | 2 |
| Riel de 3.3 V, junto a la huella | 1 |
| DFPlayer (VCC–GND) | 1 |

Franja del capacitor a GND, siempre.

## Revisión final (todo conectado)

| Qué medir | Correcto |
|---|---|
| Riel de 5 V con todo encendido y el motor girando | no baja de 4.7 V |
| Riel de 3.3 V con todo encendido | no baja de 3.2 V |
| Prueba de sacudir: con el multímetro en cada GPIO de sensor, mueve el mazo de cables | ningún valor brinca |
