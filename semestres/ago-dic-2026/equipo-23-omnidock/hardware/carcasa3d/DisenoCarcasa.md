# 🧩 Diseño de la carcasa modular — OmniDock (FDM) · versión 3 económica

Carcasa impresa en 3D en **PLA negro**. El modelo de bloques interactivo está en [`OmniDock3D.jsx`](OmniDock3D.jsx) (React + react-three-fiber + drei). Las medidas de este documento son las mismas constantes que usa ese componente.

| | Versión 1 | Versión 2 | **Versión 3 (económica)** |
|---|---|---|---|
| Envolvente (ancho × fondo × alto) | 200 × 180 × 276 mm | 180 × 160 × 256 mm | **180 × 160 × 234 mm** |
| Filamento (medido en los STL) | — | ~1 560 g (2 rollos) | **~950 g (1 rollo de 1 kg)** |
| Material | PLA + PETG | PLA + PETG | **Solo PLA negro** |
| Piezas impresas | 13 | 13 | **11** (sin bandeja ni cajón) |
| Tornillos | — | 42 M3 × 10 + 42 insertos | **35 M3 × 10 + 1 M3 × 50; insertos opcionales** |

Ejes: X = ancho, Y = alto, Z = fondo (frente +). Ninguna pieza supera 180 × 160 mm de planta.

---

## Archivos para imprimir

Las piezas listas para el laminador están en [`stl/`](stl/). Cada una va en su propio archivo, ya orientada y sin soportes. La tabla de impresión, el orden recomendado y la tornillería están en [`stl/README.md`](stl/README.md).

Las STL son **la referencia para fabricar**. El visor 3D es un diagrama de bloques. Al modelar las piezas reales se simplificaron estos detalles para que se impriman sin soportes y con menos piezas:

| Detalle | En el visor | En las STL |
|---|---|---|
| Motor TT | Soporte basculante con resorte | **Abrazadera fija** en U; la goma de la llanta da la presión |
| Lector AS608 | Cuna atornillada | **Cuna impresa en P4**: el lector se baja desde arriba y la ventana del chaflán no lo deja salir |
| Biseles de ranura y huella | Ganchos por dentro | **2 tornillos desde fuera** cada uno |
| Reed MC-38 | Bajo el piso de P3 | **En el piso de la bóveda, detrás del umbral**; el imán va abajo en la puerta |
| Bisagra | Pasador al frente | **Oculta en el marco** con tornillo M3 × 50; el piso de P3 tapa su cabeza; abre ~80° |
| Cámara | Voladizo desde la pared | **Brazo sobre 2 postes** |
| Riel de monedas | Dinteles de clic, garganta y bolsillo de rebose | Ventanas fijas y tope final. Para calibrar se cambia `h` en el generador y se reimprime solo el cartucho (12 g) |
| Divisiones del ducto | Solo arriba | **De altura completa**: así no quedan colgando al imprimir |
| P3 ↔ P4 | Broches y pines | **Solo los 4 tornillos** |
| Tapa | Cola de milano con clic | Asentada en repisas, con **2 tornillos** atrás |
| Rejilla de la bocina | Pieza aparte | **Integrada en el chaflán** |

---

## 0. Qué se quitó para abaratar la impresión

| Cambio | Ahorro aprox. |
|---|---:|
| Sin **cajón organizador**: el dinero cae al piso de la bóveda y un umbral de 15 mm lo detiene al abrir la puerta | 205 g |
| Sin **bandeja deslizable**: las dos protoboards se pegan dentro de un marco bajo del zócalo. La parte trasera queda abierta: ventila y deja el USB, la microSD y el jack a la mano | 97 g |
| **Piso del zócalo en marco** (perímetro de 12 mm + 2 travesaños) en lugar de placa completa | ~65 g |
| **Bóveda de 70 mm** de alto (antes 92) y pared de **2.7 mm** en PLA (antes 4 mm en PETG) | ~155 g |
| **Paredes de 2.2 mm** en P3 y P4, **1.8 mm** en el zócalo y **2 mm con nervios** en la tapa | ~100 g |
| **Un solo ducto de monedas**, con divisiones solo en los 30 mm de arriba, donde están los sensores | ~30 g |
| Bisel de la ranura de 4 mm (antes 7) | ~10 g |

**Lo que no se quitó**, porque es lo que hace funcionar el proyecto:
- el cartucho del riel con sus dinteles;
- el braille y los relieves;
- el chaflán con el lector y la bocina;
- los tornillos que entran desde dentro de la bóveda.

**Costo estimado por pieza:**

| Pieza | Filamento |
|---|---:|
| P1 Zócalo | 76 g |
| P2 Bóveda | 241 g |
| P2b Puerta | 33 g |
| P3 Módulo de billetes | 318 g |
| P4 Clasificador | 165 g |
| P4c Tapa | 69 g |
| P4b Cartucho del riel | 12 g |
| Piezas chicas | 37 g |
| **Total** | **~950 g** |

Estas cifras son el volumen de las STL como si salieran 100 % sólidas. Con relleno al 10–15 % en postes y refuerzos, tu laminador (Cura, PrusaSlicer, Bambu Studio) dará un poco menos y el tiempo exacto.

**Para gastar todavía menos:**
- **Capa de 0.28 mm** en P1–P4 y la tapa. Usa 0.2 mm solo en las piezas chicas y en las que llevan braille.
- **Relleno de 10 %:** con paredes tan delgadas casi todo es perímetro, así que el relleno casi no cuenta.
- **Imprime primero P4 y P3** y prueba el riel y la ranura antes de imprimir la bóveda. Si algo falla, reimprimes solo el módulo afectado.

## 0b. ¿Aguantan esos grosores?

Una primera versión económica tenía paredes de 1.6–1.8 mm y pesaba ~800 g. Al revisar la rigidez (no es una prueba física) salieron **tres puntos débiles**. Se reforzaron solo esos, por ~75 g más:

| Punto débil | Qué pasaba | Refuerzo | Rigidez |
|---|---|---|---|
| **Tapa** de 1.6 mm, con 123 mm sin apoyo | Se hundiría al empujar una moneda en el embudo | 2 mm + 2 nervios de 5 mm por debajo | ~5× más rígida |
| **Techo de la bóveda** (piso de P3) de 2.4 mm, con 160 mm sin apoyo | Se pandearía con el motor y el resorte encima, y cedería si alguien empuja desde dentro | 2.7 mm + 2 nervios de 6 mm | ~4× más rígido |
| **Paredes laterales** de P3 y P4 de 1.8 mm | Se sentirían blandas al cargar la alcancía de los costados | 2.2 mm (5 líneas) | ~1.8× más rígidas |

- **Bóveda:** pasa de 2.4 a 2.7 mm (6 líneas).
- **Zócalo:** pasa de 1.6 a 1.8 mm. Es la base que carga todo el peso hacia la mesa.
- En una pared, la rigidez crece con el cubo del grosor. Por eso un poco más de grosor rinde mucho, y los nervios rinden todavía más que engrosar toda la pieza.
- Todos los grosores son **múltiplos de la línea de 0.45 mm** (boquilla de 0.4). Así el laminador hace perímetros completos y no deja huecos ni rellenos raros dentro de la pared.

**Lo que no hace falta engrosar:**
- **Chaflán (2.6 mm):** ya era más grueso porque sostiene el lector y la bocina.
- **Puerta (3 mm):** el brazo del servo la trabaja de canto.
- **Postes de los tornillos:** son sólidos.

Si al imprimir una pieza la sienten blanda, sube a **4 perímetros mínimo** y a **15 % de relleno giroide** en esa pieza, en lugar de engrosar todo.

## 1. Qué se compactó (versión 2)
- **Electrónica:** en la versión 2 se usaba una placa perforada de 90 × 70 mm. En la versión final se volvió a las protoboards: **dos de 830 puntos juntas**, acostadas a lo ancho (165 × 110 mm), sin cambiar el tamaño de la caja.
  - ESP32, MB102 y DFPlayer entran en tiras hembra soldadas: se cambian igual que antes, pero no se sueltan con la vibración del motor.
  - La MB102 conserva su forma de conectarse: sus pines de riel entran en tiras hembra con la misma separación.
- **Cámara en voladizo** desde la pared izquierda, junto a la llanta, inclinada 10° hacia el centro. Ya no necesita un puente que cruce el paso del billete.
- **Paredes de 2.6 mm** (6 líneas) en los módulos que no guardan dinero. La bóveda sigue en 4 mm.
- **Chaflán de 40 mm** en lugar de 45 mm.
- **Riel a 7°** con la entrada en J: ganó altura útil sin hacer más alto el módulo.

## 2. Arquitectura del ensamble

| Módulo | Altura | Contenido |
|---|---|---|
| **P1 · Zócalo electrónico** | 0 → 34 | Marco para **dos protoboards de 830 puntos juntas** (165 × 110 mm), pegadas con su cinta. Jack por la pared izquierda; parte trasera abierta. |
| **P2 · Bóveda** | 34 → 104 | PLA de 2.7 mm. Frente en U (sin dintel) con umbral de 15 mm. Servo y puerta (P2b). |
| **P3 · Billetes** | 104 → 176 | Bisel (P3c) con repisa, llanta, motor basculante, cámara en voladizo (P3b), L298N, ductos y sensores de monedas. |
| **P4 · Clasificador** | 176 → 234 | Cartucho del riel (P4b), chaflán con AS608 (P4d) y rejilla (P4e), tapa deslizable (P4c). |

### Componentes del chaflán (medidas de los módulos reales)
- **Bocina en caja 3 W 8 Ω** (tipo CQRobot): 70 × 31 × 16 mm, con brida de 4 agujeros y cono ovalado.
  - Va horizontal, a la izquierda del chaflán, detrás de una **rejilla rectangular de 64 × 28 mm**.
  - Ya trae su propia caja acústica: no hace falta cámara cerrada.
  - **Sujeción:** 4 postes de presión de Ø 2.2 mm entran en los agujeros de la brida. Entre la brida y la rejilla va un empaque de fieltro de 1 mm para que no zumbe.
- **Lector AS608:** 48 × 20 × 23.5 mm, 20 g. La ventana del prisma ya viene en una cara inclinada en un extremo.
  - El cuerpo va **horizontal** en una cuna y solo la cara del prisma asoma a ras del chaflán de 45°. Así el lector entra poco en la carcasa y no hay que inclinarlo.
  - **Sujeción:** el módulo no tiene orejas para tornillos. Dos brazos de clic entran en las ranuras de sus costados.
  - **Cable:** deja 8 mm libres detrás para el conector.
  - El modelo supone que la cara del prisma está a 45°. **Mídela con un transportador** y, si es distinta, cambia `FP.slopeRun` y `FP.slopeRise` en el componente.

Recorrido del billete, sensores y servo funcionan igual que en la versión 1. El reed MC-38 ahora va escondido en el marco superior (bajo el piso de P3) y el imán en el canto superior de la puerta. Las posiciones exactas están en el componente.

---

## 3. Accesibilidad para personas ciegas

**Cada entrada tiene una forma distinta**, así se reconoce al tacto antes de leer el braille:

| Entrada | Forma al tacto | Braille | Dónde está |
|---|---|---|---|
| Monedas | Plato redondo con aro en relieve | MONEDA (delante del embudo) | Tapa, lado izquierdo |
| Huella | Cuna en U bajo la ventana del lector | HUELLA (bajo la cuna) | Chaflán, lado derecho |
| Billetes | Repisa de 9 mm bajo la ranura y flechas en V | BILLETE (sobre la ranura) | Centro del frente |
| Bóveda | Tres barras verticales en el tirador | — | Puerta, lado derecho |
| Altavoz | Rejilla de hexágonos | — | Chaflán, lado izquierdo |

- **Línea guía:** un relieve de 3 mm corre desde el borde frontal de la tapa hasta el rótulo MONEDA y el embudo. La mano lo sigue sin buscar.
- **Punto de orientación:** un punto grande al centro del borde frontal de la tapa indica dónde está el frente.
- **Orden fijo de arriba abajo:** monedas → huella y altavoz → billetes → puerta.
- **Repisa del billete:** el billete se apoya en ella y se desliza hacia la ranura. No hace falta atinarle a 3.5 mm en el aire.
- **Cuna en U del AS608:** al apoyar la yema en la U, el dedo queda centrado en el prisma.
- **Medidas del braille** (norma de señalización): punto Ø 1.5 mm y 0.6 mm de alto; 2.5 mm entre puntos; 6.2 mm entre celdas. Las letras usadas son iguales en el braille español.

---

## 4. Riel de monedas rediseñado (cartucho P4b)

La moneda **rueda de canto** sobre un riel a 7°, recargada en una placa inclinada 15° hacia atrás. Cae por la primera ventana más alta que su diámetro.

| Moneda | Diámetro | Alto de ventana | Largo de ventana | Sensor |
|---:|---:|---:|---:|---|
| $1 | 21.0 mm | 22.0 mm | 26 mm | GPIO 13 |
| $2 | 23.0 mm | 24.2 mm | 28 mm | GPIO 14 |
| $5 | 25.5 mm | 26.7 mm | 31 mm | GPIO 26 |
| $10 | 28.0 mm | 30.0 mm | 33 mm | GPIO 33 |

Mejoras sobre la versión 1:
1. **Cartucho extraíble.** Riel, placa, garganta, curva en J y bolsillo de rebose forman una sola pieza.
   - Se saca hacia arriba por un asa después de deslizar la tapa. Un atasco se resuelve en segundos, sin herramientas.
   - Dos retenes de clic lo fijan a las paredes de P4.
2. **Entrada en J.** La moneda cae de canto por una garganta de 33 × 6 mm a una curva de radio 10 mm, que convierte la caída en rodada lenta.
   - En la versión 1 la moneda caía directo sobre el riel y podía rebotar a la ventana equivocada.
3. **Dinteles intercambiables.** El borde superior de cada ventana es una pieza de clic de 30 × 3 × 3 mm.
   - Imprime juegos de −0.4, −0.2, 0, +0.2 y +0.4 mm, marcados con muescas.
   - Calibras cambiando un dintel, sin reimprimir el riel.
4. **Ventanas a la medida.** El largo de cada ventana es el diámetro + ~5 mm. La de $1 es más corta y deja 7 mm de arranque después de la J.
5. **Bolsillo de rebose** al final del riel. Ahí quedan las monedas de $20 (Ø 32 mm) o un objeto extraño, y se vacía al sacar el cartucho.
6. **Ducto recto:** cada ventana cae justo sobre su sensor y, debajo de los sensores, las monedas caen juntas a la bóveda. No hay codos donde se atore una moneda.

**Calibración:**
1. Deja caer 20 monedas de cada denominación.
2. Si una moneda chica pasa de largo, sube su dintel 0.2 mm.
3. Si una grande cae antes, bájalo 0.2 mm.
4. Repite hasta que no haya errores.
5. Ajusta el potenciómetro de cada FC-51 con el ducto vacío, justo debajo del punto donde se activa.

**Limitación:** la moneda de 50 ¢ (Ø 17 mm) cae en la ventana de $1. Se resuelve con una quinta ventana previa de 18.5 mm hacia un vaso de "otras", a cambio de unos 30 mm más de ancho.

---

## 4b. ¿Va a funcionar con monedas mexicanas?

Medidas de las monedas: $1 = 21 mm, $2 = 23 mm, $5 = 25.5 mm, $10 = 28 mm (la nueva de $10 conserva los 28 mm). Entre una moneda y la siguiente solo hay **2 a 2.5 mm de diferencia**. Con ventanas a la mitad, cada moneda tiene **1.0 a 1.5 mm de margen**: suficiente si se calibra, pero no sale perfecto a la primera.

**Fallas que tenía la primera versión y ya se corrigieron en las STL:**

| Falla | Por qué fallaba | Corrección |
|---|---|---|
| Riel plano de 6 mm | La moneda podía rodar pegada a la placa o 4 mm adelante. Eso cambia su altura efectiva casi 1 mm, que es todo el margen | Cara del riel **inclinada 15° hacia la placa**: la moneda siempre rueda en el rincón |
| Alto de ventana medido desde el riel | Con el rincón la moneda baja 1.6 mm, y todas habrían caído una ventana antes | Ventanas medidas **desde el rincón** |
| Ventanas cortas (diámetro + 5 mm) | Al llegar a la última ventana la moneda va a ~0.2 m/s. En los ~45 ms que tarda en voltearse avanza ~9 mm y chocaba con el borde de salida | Ventanas **del ancho del ducto** (31–35 mm); el 4.º ducto se ensanchó a 38 mm |

**Lo que sigue siendo un riesgo:**
- **Fricción contra la placa.** A 7° la moneda avanza solo si la fricción del plástico con el metal es menor de ~0.45. Con PLA liso funciona. Si la cara de la placa queda rugosa, las monedas se frenan: lija o imprime con planchado.
- **Rebotes.** Si una moneda brinca más de 1 mm puede caer en una ventana antes. Suéltala en el embudo, no la avientes.
- **50 ¢ (17 mm) y 20 ¢:** caen en la ventana de $1 y se contarían como $1. **$20 (32 mm):** no cae en ninguna y se queda en el tope final, sin contarse.
- **Dos monedas seguidas:** el firmware ignora el mismo sensor durante 220 ms. Mete las monedas **de una en una**.

**Cómo confirmarlo antes de gastar en lo demás:** imprime el cartucho (~31 g), ponlo dentro de P4 sin pegar y prueba 20 monedas de cada denominación (ver [`stl/README.md`](stl/README.md)). Si alguna denominación falla, ajusta su `h` en el generador y reimprime solo el cartucho.

## 5. Uniones con seguro y armado

| Unión | Dónde | Cómo se arma | Cómo se desarma |
|---|---|---|---|
| Pines cónicos Ø 4 y Ø 6 mm | Entre todos los módulos | Uno delgado y uno grueso: solo entra en una posición | Se levanta el módulo |
| Tornillos M3 × 10 + insertos | P1↔P2, P2↔P3 (y P3↔P4 desde dentro de P4) | Desde **dentro** de la bóveda | Solo con la puerta abierta (huella) |
| 4 broches elásticos | P3↔P4 | Cierran solos al bajar P4 | Empujando con un clip por 4 orificios laterales |
| Cola de milano + retén | Tapa (P4c) | Se desliza hasta el clic | Se jala |
| Pasador cautivo Ø 3 mm | Bisagra de la puerta | Nudillo superior ciego y tapón inferior a presión | Solo con la puerta abierta |
| Retenes de clic | Cartucho, tapa y biseles | Lengüeta de 1.6 mm con resalte de 0.8 mm | Presionando la lengüeta |
| Ganchos traseros | Biseles de ranura, AS608 y rejilla | Entran a presión desde fuera | Solo desde dentro: no se arrancan desde fuera |
| Postes | L298N y FC-51 | Un tornillo M3 × 10 por agujero de la placa | Llave Allen de 2 mm |
| Conectores JST-XH | Cada mazo de cables | Un conector por subsistema, con seguro | Se desconecta un mazo, no 20 Dupont |

**Secuencia de armado** (el visor la anima paso a paso):
1. **Electrónica en el zócalo:** módulos en la placa, placa atornillada a los travesaños (4 tornillos) y mazos JST conectados.
2. **Bóveda sobre el zócalo:** pines y 4 tornillos M3 desde dentro.
3. **Servo y puerta:** servo con su abrazadera y puerta con el pasador cautivo.
4. **Módulo de billetes:** bisel a presión desde fuera. Se baja sobre la bóveda y se atornilla desde dentro con la puerta abierta.
5. **Clasificador:** AS608 y rejilla a presión, cartucho hasta el clic. Se baja P4 y los broches cierran solos.
6. **Tapa:** se desliza de atrás hacia adelante hasta el clic del seguro.

---

## 5b. Tornillería: un solo tamaño

Toda la carcasa usa **un único tornillo**, el M3 × 10 mm. Para ahorrar, se rosca **directo al plástico** en agujeros de Ø 2.6 mm. Los insertos de latón son opcionales.

**Lista de compra**

| Cantidad | Pieza | Especificación |
|---:|---|---|
| 50 (se usan 30) | Tornillo M3 × 10 mm | ISO 7380, cabeza de botón con hexágono interior, acero inoxidable A2 o negro |
| Opcional: 50 | Inserto roscado M3 termofijado | Latón, 5.7 mm de largo, Ø exterior 4.6 mm (agujero Ø 4.0 mm). Solo si van a armar y desarmar muchas veces |
| 1 | Llave Allen de 2 mm | La única herramienta para armar |
| 1 | Punta para insertos M3 del cautín | Opcional: la punta normal sirve con cuidado |

**Dónde va cada tornillo**

| Lugar | Tornillos |
|---|---:|
| Zócalo ↔ bóveda (desde dentro de la bóveda) | 4 |
| Bóveda ↔ módulo de billetes (desde dentro de la bóveda) | 4 |
| Módulo de billetes ↔ clasificador (desde dentro de P4, con tapa y cartucho fuera) | 4 |
| Tapa (atrás) | 2 |
| Puente H L298N | 4 |
| Abrazadera del motor TT | 2 |
| Pisadores del servo MG90S | 2 |
| Brazo de la cámara | 2 |
| Bisel del AS608 (desde fuera) | 2 |
| Barra que prensa la bocina contra la rejilla | 2 |
| Bisel de la ranura de billetes (desde fuera) | 2 |
| **Total** | **30** |

**Por qué M3 × 10 alcanza en todos los lugares:** lo más grueso que atraviesa un tornillo son 4 mm (el piso o la pestaña de la bóveda). Quedan 6 mm de rosca en el plástico o en el inserto. En placas de 1.6 mm (L298N, FC-51, placa de control) el tornillo pasa el inserto y sigue en el agujero ciego, por eso todos los agujeros ciegos se hacen de **7 mm de profundidad**.

**Lo que se queda sin tornillo:**
- **Servo y bocina:** sus agujeros son de unos 2 mm, no entra un M3. Por eso van sujetos con abrazaderas o barras que sí usan M3.
- **AS608:** se sostiene con clics en sus ranuras laterales.
- **Bisagra:** usa un pasador liso impreso, a propósito. Un tornillo ahí se podría quitar desde fuera con la puerta cerrada.
- **Cartucho del riel y tapa:** van con clic, para quitar una moneda atorada sin herramientas.

**Sin cautín:** el mismo tornillo se puede roscar directo en un agujero de Ø 2.6 mm, sin inserto. Aguanta unos 5 armados y desarmados; los insertos aguantan cientos.

---

## 6. Tolerancias y fabricación (boquilla 0.4 mm)

### Material
- **Todo en PLA negro:** un solo rollo y sin cambiar de material. El negro además evita reflejos en los sensores FC-51.
- Los 4 broches elásticos llevan un brazo más largo (18 mm) para que el PLA no se rompa.
- **PLA:** el resto. **PLA negro mate** en los ductos, para que los FC-51 no detecten reflejos.
- Ninguna pieza de PLA debe tocar el disipador del L298N.

### Paredes

| Pieza | Pared | Relleno |
|---|---|---|
| P2 bóveda y piso de P3 | 2.7 mm (6 líneas) | 10 % · nervios de 6 mm bajo el piso de P3 |
| P2b puerta | 3.0 mm | 15 % |
| P3, P4 | 2.2 mm (5 líneas de 0.45) | 10 % |
| P1 zócalo | 1.8 mm (4 líneas) | 10 % |
| P4c tapa | 2.0 mm + 2 nervios de 5 mm | 10 % |
| Cartucho del riel | 2.4–2.5 mm | 15 % |
| Rejilla, biseles | 1.6–2.2 mm | 100 % |

### Holguras (por lado)
- **Deslizante** (tapa en cola de milano a 60°, cartucho del riel): 0.30–0.40 mm.
- **Entre módulos:** 0.25 mm.
- **A presión** (biseles, reed, rejilla): 0.10–0.15 mm.
- **Tornillo directo al plástico:** agujero de Ø 2.6 mm y 7 mm de profundidad, en postes de Ø 7 mm o más. Agujero de paso: Ø 3.4 mm. Con inserto opcional, el agujero es de Ø 4.0 mm.
- **Pasador de la bisagra:** Ø 3.3 mm en los nudillos de la puerta y Ø 2.9 mm en los del marco.
- **Broche elástico:** brazo de 14 mm, 1.6 mm de grueso y gancho de 1.2 mm (deformación ≈ 1.5 %).
  - Imprímelo acostado en PLA, como pieza aparte que entra en una ranura de P3, con el brazo de 18 mm. Así las capas corren a lo largo del brazo y no se rompe por la línea de capa.

### Ranura de billetes y AS608
- **Ranura:**
  - 72 × 3.5 mm, con repisa de 9 mm y embudo a 45°.
  - Guías interiores a 70 mm.
  - Plataforma con planchado (*ironing*).
- **AS608:**
  - Cuna de 20.6 × 23.5 mm (0.3 mm por lado).
  - Los brazos de clic tienen 1.6 mm de grueso y un resalte de 0.8 mm que entra en las ranuras laterales.
  - La cara del prisma queda 0.9 mm bajo el bisel, y la abertura mide 22 × 27 mm.
- **Bocina:**
  - Postes de presión de Ø 2.2 mm con 0.1 mm de interferencia en los agujeros de la brida (mide el agujero; suele ser de 2.0 a 2.5 mm).
  - La rejilla tiene 1.6 mm de espesor y 100 % de relleno.

### Orientación de impresión

| Pieza | Orientación | Por qué |
|---|---|---|
| P1, P2, P3, P4 | De pie, piso en la cama | El frente en U y el chaflán a 45° no necesitan soportes |
| P2b Puerta | **Cara exterior hacia arriba** | Las barras táctiles salen limpias. Agujeros de bisagra en forma de lágrima |
| P3c Bisel de ranura | **Cara frontal hacia arriba**, capa de 0.12 mm al final | El braille y las flechas salen redondos. La ranura es un agujero: cero puentes |
| P4d Bisel AS608 | **Cara visible hacia arriba** | Braille y cuna en U |
| P4c Tapa | **Cara superior hacia arriba** | Braille, aro y línea guía. La garganta está en el cartucho, así que no cuelga nada |
| P4b Cartucho | Apoyado en la cara trasera de la placa | Las ventanas quedan en la primera capa y la pista sale lisa |
| Dinteles, broches | Acostados | Capas a lo largo de la pieza |
| P4e Rejilla | Plana | 100 % de relleno |

> El braille **siempre** se imprime con la cara de lectura hacia arriba. Impreso contra la cama, los puntos salen planos e ilegibles.

### Antes de imprimir todo
Imprime estos cupones de prueba (alrededor de 1.5 h en total):
1. Un juego de dinteles.
2. El bolsillo del AS608.
3. La ranura con su repisa.
4. Un broche elástico.
5. Un rótulo braille. Pídele a una persona que lea braille que lo revise.

---

### Ver el modelo 3D

```bash
npm i react@18 react-dom@18 three @react-three/fiber@8 @react-three/drei@9
```

```jsx
import OmniDockViewer from './OmniDock3D.jsx';
export default function App() { return <OmniDockViewer />; }
```
