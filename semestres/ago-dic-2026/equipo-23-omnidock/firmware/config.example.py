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

# True si los LED blancos (GPIO 23) prenden con el pin en 0 (LED hacia el GPIO o transistor PNP)
LUZ_ENCENDIDA_EN_BAJO = False
