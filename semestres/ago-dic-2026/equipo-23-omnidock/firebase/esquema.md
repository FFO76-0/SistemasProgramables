# Esquema de Base de Datos — Firebase Realtime Database

> **Proyecto:** OmniDock — Alcancía Inteligente  
> **Archivo:** `esquema.md`  
> **Objetivo:** Estructura de la base de datos Firebase RTDB (lecturas, eventos de IA y estado actual).  
> **Equipo:** Israel Domínguez Zendejas (23240380), Jesús Fernández Olmos (23240357), Emilio Uriel Rocha Manzano (23240356)  
> **Materia:** Sistemas Programables — ISC TecNM León · **Semestre:** ago-dic-2026

La base de datos tiene tres colecciones dentro del nodo `/omnidock/`. Solo escribe el servidor (`servidor/mqtt_bridge.py`) con el SDK de administrador y la cuenta de servicio `credenciales_firebase.json`. Cada evento se guarda con la clave `{timestamp}` en milisegundos.

```text
/omnidock/
  /lecturas/{timestamp}/      ← sensores: monedas, huella y puerta
  /eventos_ia/{timestamp}/    ← cada decisión de la IA sobre un billete
  /estado_actual/             ← saldo y estado; se sobrescribe en cada cambio
```

## 1. `/omnidock/lecturas/{timestamp}/`
Historial de los sensores físicos.

| Sensor | Ejemplo | Cuándo se escribe |
|---|---|---|
| Riel de monedas | `{"sensor": "rampa_monedas", "valor": 5, "timestamp": "2026-11-29T18:20:11"}` | Cada moneda clasificada ($1, $2, $5 o $10) |
| Lector de huella AS608 | `{"sensor": "as608", "estado": "acceso_concedido", "id": 1}` | Huella reconocida (se abre el seguro) |
| Lector de huella AS608 | `{"sensor": "as608", "estado": "acceso_denegado"}` | Huella no registrada |
| Reed switch MC-38 | `{"sensor": "mc38", "abierta": true}` | La puerta cambia de estado |

## 2. `/omnidock/eventos_ia/{timestamp}/`
Cada billete que pasa por la cámara.

```json
{
  "deteccion": "billete_200_mxn",
  "accion": "PULL_MOTOR_Y_AUDIO",
  "confianza": 0.97,
  "timestamp": "2026-11-29T18:21:40"
}
```

| Campo | Valores |
|---|---|
| `deteccion` | `billete_20_mxn`, `billete_50_mxn`, `billete_100_mxn`, `billete_200_mxn`, `billete_500_mxn` o `rechazado` |
| `accion` | `PULL_MOTOR_Y_AUDIO` (se guarda y se anuncia) o `REJECT_MOTOR` (se devuelve) |
| `confianza` | Probabilidad de la red, de 0 a 1 |

## 3. `/omnidock/estado_actual/`
Estado completo de la alcancía. Se sobrescribe en cada cambio y es lo mismo que el servidor publica en `omnidock/servidor/saldo` para el dashboard.

```json
{
  "saldo_total": 670,
  "puerta_abierta": false,
  "monedas": { "1": 5, "2": 10, "5": 3, "10": 2 },
  "billetes": { "20": 2, "50": 1, "100": 1, "200": 0, "500": 1 },
  "historial": [ { "hora": "18:20:11", "evento": "Moneda ingresada ($5 MXN)", "monto": 5, "categoria": "moneda" } ],
  "firebase_sync": true
}
```

## Reglas de seguridad (`reglas.json`)
Lectura y escritura cerradas para cualquier cliente (`".read": false`, `".write": false`). El servidor usa el SDK de administrador, que no pasa por estas reglas, y el dashboard recibe los datos por MQTT. Así nadie puede leer el saldo ni cambiarlo desde internet con la URL de la base.

Si Firebase no responde, el servidor guarda el saldo en `servidor/estado_boveda.json` y el dashboard muestra **"Alerta: Firebase Caído"**.
