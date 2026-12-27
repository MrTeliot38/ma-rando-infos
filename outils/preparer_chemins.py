#!/usr/bin/env python3
"""Découpe les fichiers de chemins de BRouter (.rd5, carrés de 5°) en carrés de 1° pour les prendre en ligne.

    python outils/preparer_chemins.py dossier_rd5 dossier_sortie

Un téléphone ne télécharge ainsi que le coin où l'on marche (quelques Mo) au lieu de 100 Mo ou plus.
Un .rd5 contient déjà 25 parties d'un degré : on les sépare sans rien changer dedans.
"""
import json, pathlib, struct, sys, time

entree, sortie = map(pathlib.Path, sys.argv[1:3])
index = {}
version = time.strftime("%Y%m%d")
for f in sorted(entree.glob("*.rd5")):
    d = f.read_bytes()
    fins = [v & 0xFFFFFFFFFFFF for v in struct.unpack(">25Q", d[:200])]
    assert fins == sorted(fins) and 200 <= fins[-1] <= len(d) < 2**31, f"{f.name} : fichier abîmé"
    dossier = sortie / version / f.stem
    dossier.mkdir(parents=True, exist_ok=True)
    debut = 200
    for k, fin in enumerate(fins):
        if fin > debut:
            (dossier / f"{k}.bin").write_bytes(d[debut:fin])
        debut = fin
    # L'en-tête et la fin (contrôles) sont petits et toujours lus : ils voyagent avec l'index.
    index[f.stem] = {"taille": len(d), "fins": fins, "entete": d[:200].hex(), "queue": d[fins[-1]:].hex()}
    tailles = [b - a for a, b in zip([200] + fins, fins) if b > a]
    # Place réservée à chaque carré par l'appli (Carres.kt, carres.js).
    assert max(tailles) < 2**25, f"{f.name} : carré trop gros"
    print(f"{f.stem} : {len(tailles)} carrés, {min(tailles) / 1e6:.1f} à {max(tailles) / 1e6:.1f} Mo")
(sortie / "index.json").write_text(json.dumps({"version": version, "carres": index}, separators=(",", ":")), encoding="utf-8")
