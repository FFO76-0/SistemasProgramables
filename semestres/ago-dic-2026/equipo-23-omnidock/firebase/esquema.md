# Esquema de Base de Datos - Firebase Realtime Database
# Proyecto: OmniDock - Alcancía Inteligente

La base de datos de OmniDock utiliza un modelo NoSQL estructurado en tres colecciones principales dentro del nodo raíz del proyecto (`/omnidock/`), cumpliendo con los requerimientos de integración del sistema IoT.

## Estructura de Nodos

### 1. `/omnidock/estado_actual/`
Almacena la fotografía más reciente del estado global del sistema. Se sobrescribe constantemente para alimentar el dashboard web en tiempo real.

```json
{
  "saldo_total": 670,
  "puerta_abierta": false,
  "monedas": {
    "1": 5,
    "2": 10,
    "5": 3,
    "10": 2
  },
  "billetes": {
    "20": 2,
    "50": 1,
    "100": 1,
    "200": 0,
    "500": 1
  }
}