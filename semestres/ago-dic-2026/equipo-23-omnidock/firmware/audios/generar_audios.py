# ===========================================================================
# Proyecto: OmniDock - Alcancía Inteligente
# Archivo:  generar_audios.py
# Objetivo: Script auxiliar (gTTS) para generar las voces MP3 del DFPlayer.
# Equipo:   Israel Domínguez Zendejas (23240380),
#           Jesús Fernández Olmos (23240357),
#           Emilio Uriel Rocha Manzano (23240356)
# Materia:  Sistemas Programables - ISC TecNM León
# Semestre: ago-dic-2026
# ===========================================================================

from gtts import gTTS
import os

audios = {
    1: "Moneda de un peso.",
    2: "Moneda de dos pesos.",
    3: "Moneda de cinco pesos.",
    4: "Moneda de diez pesos.",
    5: "Billete aceptado. Añadiendo al saldo.",
    6: "Billete no reconocido. Por favor, intente de nuevo.",
    7: "Acceso autorizado. Seguro liberado.",
    8: "Alerta. Acceso denegado.",
    9: "Billete de cincuenta pesos aceptado.",
    10: "Billete de cien pesos aceptado.",
    11: "Billete de doscientos pesos aceptado.",
    12: "Billete de quinientos pesos aceptado.",
    13: "Billete de veinte pesos aceptado."
}

# Los MP3 quedan en firmware/audios/mp3/: copia esa carpeta tal cual a la raíz de la microSD.
CARPETA_MP3 = os.path.join(os.path.dirname(os.path.abspath(__file__)), "mp3")


def generar_mp3():
    os.makedirs(CARPETA_MP3, exist_ok=True)
    
    for numero, texto in audios.items():
        tts = gTTS(text=texto, lang='es', tld='com.mx')
        nombre_archivo = os.path.join(CARPETA_MP3, f"{numero:04d}.mp3")
        tts.save(nombre_archivo)
        print(f"Generado: {nombre_archivo} -> '{texto}'")

if __name__ == "__main__":
    print("Generando audios para DFPlayer Mini...")
    generar_mp3()
    print("¡Listo! Copia los archivos de la carpeta 'mp3' a tu tarjeta MicroSD.")