// ================================================================
//  JEU DE GO — SCRIPT JAVASCRIPT
//  Gère : captures, ko, suicide, passer, handicap, komi, score.
// ================================================================

// ────────────────────────────────────────────────────────────────
//  1. VARIABLES GLOBALES (L'état actuel de la partie)
// ────────────────────────────────────────────────────────────────
let plateau = []; // Grille (tableau 2D) : null = vide | "noir" | "blanc"
let taille = 19; // Taille du goban (9, 13 ou 19)
let joueur = "noir"; // À qui le tour ?
let komi = 7.5; // Bonus de points pour blanc
let partieEnCours = false; // Vrai si on joue, Faux si la partie est finie
let phaseFinale = false; // Vrai quand on doit sélectionner les pierres mortes

let prisonniers = { noir: 0, blanc: 0 }; // Nombre de pierres capturées
let historique = []; // Mémorise tous les plateaux (pour la règle du Ko et le bouton Revoir)
let dernierPassage = false; // Pour savoir si le joueur précédent vient de passer
let indexRevue = -1; // Pour savoir à quel coup on est quand on clique sur "Revoir"
let pierresMortes = new Set(); // Liste des pierres cliquées à la fin
let modeJeu = "pvp"; // "pvp" (Humain/Humain) ou "pve" (Humain/Ordi)

// Positions des points noirs (Hochi) sur le plateau
const HOCHI = {
  9: [
    [2, 2],
    [2, 6],
    [6, 2],
    [6, 6],
  ],
  13: [
    [3, 3],
    [3, 9],
    [9, 3],
    [9, 9],
    [6, 6],
  ],
  19: [
    [3, 3],
    [3, 9],
    [3, 15],
    [9, 3],
    [9, 9],
    [9, 15],
    [15, 3],
    [15, 9],
    [15, 15],
  ],
};

// Positions des pierres de handicap
const HANDICAP = {
  9: {
    2: [
      [2, 6],
      [6, 2],
    ],
    3: [
      [2, 6],
      [6, 2],
      [6, 6],
    ],
    4: [
      [2, 2],
      [2, 6],
      [6, 2],
      [6, 6],
    ],
  },
  13: {
    2: [
      [3, 9],
      [9, 3],
    ],
    3: [
      [3, 9],
      [9, 3],
      [9, 9],
    ],
    4: [
      [3, 3],
      [3, 9],
      [9, 3],
      [9, 9],
    ],
    5: [
      [3, 3],
      [3, 9],
      [9, 3],
      [9, 9],
      [6, 6],
    ],
  },
  19: {
    2: [
      [3, 15],
      [15, 3],
    ],
    3: [
      [3, 15],
      [15, 3],
      [15, 15],
    ],
    4: [
      [3, 3],
      [3, 15],
      [15, 3],
      [15, 15],
    ],
    5: [
      [3, 3],
      [3, 15],
      [15, 3],
      [15, 15],
      [9, 9],
    ],
    9: [
      [3, 3],
      [3, 9],
      [3, 15],
      [9, 3],
      [9, 9],
      [9, 15],
      [15, 3],
      [15, 9],
      [15, 15],
    ],
  },
};

// ────────────────────────────────────────────────────────────────
//  2. DÉMARRAGE DE LA PARTIE
// ────────────────────────────────────────────────────────────────
function initPartie() {
  // On récupère les choix de l'utilisateur dans le HTML
  taille = parseInt(document.getElementById("taille-goban").value);
  komi = parseFloat(document.getElementById("komi").value);
  modeJeu = document.getElementById("mode-jeu").value;
  let handicap = parseInt(document.getElementById("handicap").value) || 0;

  // Réinitialisation de toutes les variables
  plateau = Array.from({ length: taille }, () => Array(taille).fill(null)); // Crée une grille vide
  joueur = "noir";
  prisonniers = { noir: 0, blanc: 0 };
  historique = [];
  dernierPassage = false;
  partieEnCours = true;
  phaseFinale = false;
  indexRevue = -1;
  pierresMortes.clear();

  // Gestion du Handicap : si handicap, on place les pierres et Blanc commence
  if (handicap >= 2 && HANDICAP[taille]?.[handicap]) {
    HANDICAP[taille][handicap].forEach(([r, c]) => (plateau[r][c] = "noir"));
    joueur = "blanc";
    komi = 0.5; // Le komi passe à 0.5 en partie à handicap
    document.getElementById("komi").value = "0.5";
  }

  historique.push(copierPlateau(plateau)); // On sauvegarde le 1er plateau

  // Remettre le bouton fin à zéro
  const btnFin = document.getElementById("btn-fin");
  btnFin.textContent = "Déclarer la fin de partie";
  btnFin.onclick = declarerFinPartie;
  document.getElementById("btn-retour")?.remove();

  afficherPlateau();
  mettreAJourInterface();
  afficherMessage("Nouvelle partie ! Tour de " + joueur + ".", "info");
}

// ────────────────────────────────────────────────────────────────
//  3. AFFICHAGE DU PLATEAU HTML
// ────────────────────────────────────────────────────────────────
function afficherPlateau() {
  const goban = document.getElementById("goban-container");
  goban.innerHTML = ""; // On vide l'ancien HTML
  goban.style.gridTemplateColumns = `repeat(${taille}, 1fr)`;
  goban.style.gridTemplateRows = `repeat(${taille}, 1fr)`;

  const hochiSet = new Set((HOCHI[taille] || []).map(([r, c]) => `${r},${c}`));

  // On crée chaque case de la grille
  for (let r = 0; r < taille; r++) {
    for (let c = 0; c < taille; c++) {
      const cellule = document.createElement("div");
      cellule.classList.add("intersection");
      cellule.dataset.r = r; // Ligne
      cellule.dataset.c = c; // Colonne

      // Dessiner le petit point noir (hochi) si besoin
      if (hochiSet.has(`${r},${c}`)) {
        const point = document.createElement("div");
        point.style.cssText =
          "position:absolute;top:50%;left:50%;transform:translate(-50%,-50%);width:20%;height:20%;background:#3d2314;border-radius:50%;pointer-events:none;z-index:1;";
        cellule.appendChild(point);
      }

      // Ajouter la pierre si la case est occupée dans le tableau JS
      if (plateau[r][c]) {
        cellule.appendChild(creerPierre(plateau[r][c]));
      } else if (partieEnCours && !phaseFinale) {
        cellule.appendChild(creerPierre(joueur, true)); // Pierre transparente au survol
      }

      // Quand on clique, ça lance la fonction gererClic
      cellule.addEventListener("click", () => gererClic(r, c));
      goban.appendChild(cellule);
    }
  }
}

function creerPierre(couleur, estFantome = false) {
  const div = document.createElement("div");
  div.classList.add("pierre", couleur);
  if (estFantome) div.classList.add("pierre-fantome");
  return div;
}

function rafraichirPierres() {
  document.querySelectorAll(".intersection").forEach((cellule) => {
    const r = parseInt(cellule.dataset.r);
    const c = parseInt(cellule.dataset.c);
    cellule.querySelectorAll(".pierre").forEach((p) => p.remove());
    if (plateau[r][c]) {
      cellule.appendChild(creerPierre(plateau[r][c]));
    } else if (partieEnCours && !phaseFinale) {
      cellule.appendChild(creerPierre(joueur, true));
    }
  });
}

// ────────────────────────────────────────────────────────────────
//  4. LE CŒUR DU JEU : ALGORITHMES DE RÈGLES (Groupes & Libertés)
// ────────────────────────────────────────────────────────────────

// Donne les coordonnées des cases voisines (Haut, Bas, Gauche, Droite)
function getVoisins(r, c) {
  const voisins = [];
  if (r > 0) voisins.push([r - 1, c]);
  if (r < taille - 1) voisins.push([r + 1, c]);
  if (c > 0) voisins.push([r, c - 1]);
  if (c < taille - 1) voisins.push([r, c + 1]);
  return voisins;
}

// Algorithme de Flood-Fill : Trouve toutes les pierres connectées et compte leurs libertés
function getGroupe(b, r, c) {
  const couleur = b[r][c];
  if (!couleur) return { groupe: [], libertes: 0 };

  const visites = new Set([`${r},${c}`]); // Pour ne pas tourner en rond
  const groupe = []; // Stocke les pierres du groupe
  const libertes = new Set(); // Stocke les cases vides autour
  const pile = [[r, c]]; // Liste d'attente à inspecter

  while (pile.length > 0) {
    const [cr, cc] = pile.pop();
    groupe.push([cr, cc]);

    // On regarde les 4 voisins de la pierre
    for (const [nr, nc] of getVoisins(cr, cc)) {
      const cle = `${nr},${nc}`;
      if (b[nr][nc] === null) {
        libertes.add(cle); // C'est une case vide = 1 liberté !
      } else if (b[nr][nc] === couleur && !visites.has(cle)) {
        visites.add(cle);
        pile.push([nr, nc]); // C'est une pierre amie, on l'ajoute à l'inspection
      }
    }
  }
  return { groupe, libertes: libertes.size };
}

// Teste si un coup est autorisé selon les règles
function essayerCoup(r, c, couleur) {
  const nouveauPlateau = copierPlateau(plateau);
  nouveauPlateau[r][c] = couleur; // On pose la pierre virtuellement

  const adversaire = couleur === "noir" ? "blanc" : "noir";
  let captures = 0;

  // 1. Vérifier si on capture des ennemis
  for (const [nr, nc] of getVoisins(r, c)) {
    if (nouveauPlateau[nr][nc] === adversaire) {
      const g = getGroupe(nouveauPlateau, nr, nc);
      if (g.libertes === 0) {
        // Ennemi à 0 liberté = Capturé ! On les retire du plateau
        g.groupe.forEach(([gr, gc]) => (nouveauPlateau[gr][gc] = null));
        captures += g.groupe.length;
      }
    }
  }

  // 2. Règle du Suicide (Interdit de jouer si notre propre groupe n'a pas de liberté)
  if (getGroupe(nouveauPlateau, r, c).libertes === 0) {
    return { valide: false, raison: "Coup suicide interdit." };
  }

  // 3. Règle du Ko (Interdit de répéter l'état exact du plateau précédent)
  const etatStr = JSON.stringify(nouveauPlateau);
  if (historique.some((h) => JSON.stringify(h) === etatStr)) {
    return { valide: false, raison: "Règle du Ko : cet état a déjà existé." };
  }

  return { valide: true, nouveauPlateau, captures };
}

// ────────────────────────────────────────────────────────────────
//  5. ACTIONS DU JOUEUR (Clic, Passer, Revoir)
// ────────────────────────────────────────────────────────────────

// Quand le joueur clique sur une case
function gererClic(r, c) {
  if (!partieEnCours || phaseFinale) return;
  if (modeJeu === "pve" && joueur === "blanc") return; // L'humain ne peut pas jouer pour l'ordi

  if (plateau[r][c] !== null) {
    afficherMessage("Cette intersection est déjà occupée.", "warning");
    return;
  }

  const resultat = essayerCoup(r, c, joueur);

  if (!resultat.valide) {
    afficherMessage(resultat.raison, "warning");
    return;
  }

  appliquerCoup(resultat);

  if (modeJeu === "pve" && joueur === "blanc" && partieEnCours) {
    afficherMessage("L'ordinateur réfléchit...", "secondary");
    setTimeout(coupIA, 500);
  }
}

// Applique réellement le coup sur le plateau
function appliquerCoup(resultat) {
  plateau = resultat.nouveauPlateau;
  prisonniers[joueur] += resultat.captures;
  historique.push(copierPlateau(plateau));
  dernierPassage = false;
  joueur = joueur === "noir" ? "blanc" : "noir"; // Au tour de l'autre
  rafraichirPierres();
  mettreAJourInterface();
  afficherMessage("", "");
}

// Bouton Passer
function passerTour() {
  if (!partieEnCours || phaseFinale) return;

  const adversaire = joueur === "noir" ? "blanc" : "noir";
  prisonniers[adversaire]++; // Donner un point à l'adversaire
  historique.push(copierPlateau(plateau));

  // Si les deux passent = Fin
  if (dernierPassage) {
    declarerFinPartie();
    return;
  }

  dernierPassage = true;
  joueur = adversaire;
  rafraichirPierres();
  mettreAJourInterface();
  afficherMessage("Passage de tour. Tour de " + joueur + ".", "secondary");

  if (modeJeu === "pve" && joueur === "blanc" && partieEnCours) {
    setTimeout(coupIA, 500);
  }
}

// Bouton Revoir
function revoir() {
  if (historique.length < 2) return;
  if (indexRevue === -1) indexRevue = historique.length - 1;
  indexRevue = Math.max(0, indexRevue - 1); // Recule d'un cran

  const etatPasse = historique[indexRevue];
  document.querySelectorAll(".intersection").forEach((cellule) => {
    const r = parseInt(cellule.dataset.r);
    const c = parseInt(cellule.dataset.c);
    cellule.querySelectorAll(".pierre").forEach((p) => p.remove());
    if (etatPasse[r][c]) cellule.appendChild(creerPierre(etatPasse[r][c]));
  });

  afficherMessage(`Coup ${indexRevue} / ${historique.length - 1}`, "secondary");

  if (!document.getElementById("btn-retour")) {
    const btn = document.createElement("button");
    btn.id = "btn-retour";
    btn.className = "btn btn-sm btn-primary ms-2";
    btn.textContent = "← Retour au jeu";
    btn.onclick = () => {
      indexRevue = -1;
      btn.remove();
      rafraichirPierres();
      afficherMessage("", "");
    };
    document.getElementById("message-jeu").after(btn);
  }
}

// ────────────────────────────────────────────────────────────────
//  6. L'ORDINATEUR (IA Basique)
// ────────────────────────────────────────────────────────────────
function coupIA() {
  if (!partieEnCours || phaseFinale || joueur !== "blanc") return;

  const coupsPossibles = [];
  // L'ordi teste toutes les cases vides du plateau
  for (let r = 0; r < taille; r++) {
    for (let c = 0; c < taille; c++) {
      if (plateau[r][c] === null) {
        const res = essayerCoup(r, c, "blanc");
        if (res.valide) {
          // Si valide, il lui donne une note
          const score = evaluerCoup(r, c, res);
          coupsPossibles.push({ r, c, res, score });
        }
      }
    }
  }

  if (coupsPossibles.length === 0) {
    passerTour(); // Il passe s'il ne peut rien faire
    return;
  }

  // Il prend les meilleurs coups et en choisit un au hasard parmi eux
  coupsPossibles.sort((a, b) => b.score - a.score);
  const top3 = coupsPossibles.slice(0, 3);
  const choix = top3[Math.floor(Math.random() * top3.length)];

  appliquerCoup(choix.res);
}

function evaluerCoup(r, c, res) {
  let score = res.captures * 15; // Capturer, c'est super !
  const centre = Math.floor(taille / 2);
  const distCentre = Math.abs(r - centre) + Math.abs(c - centre);
  score -= distCentre * 0.4; // Jouer au bord, c'est moins bien

  // Bonus pour se connecter à ses pierres
  for (const [nr, nc] of getVoisins(r, c)) {
    if (plateau[nr][nc] === "blanc") score += 2;
  }
  return score;
}

// ────────────────────────────────────────────────────────────────
//  7. FIN DE PARTIE & SCORE (Territoires)
// ────────────────────────────────────────────────────────────────
function declarerFinPartie() {
  partieEnCours = false;
  phaseFinale = true;
  rafraichirPierres();

  // On transforme les pierres en boutons cliquables
  document.querySelectorAll(".intersection").forEach((cellule) => {
    const r = parseInt(cellule.dataset.r);
    const c = parseInt(cellule.dataset.c);
    if (plateau[r][c]) {
      cellule.style.cursor = "pointer";
      cellule.onclick = () => togglePierreMorte(r, c, cellule);
    }
  });

  const btnFin = document.getElementById("btn-fin");
  btnFin.textContent = "Calculer les points";
  btnFin.onclick = calculerPoints;
  afficherMessage("Cliquez sur les pierres mortes, puis calculez.", "warning");
}

function togglePierreMorte(r, c, cellule) {
  const cle = `${r},${c}`;
  const pierre = cellule.querySelector(".pierre");
  if (!pierre) return;

  if (pierresMortes.has(cle)) {
    pierresMortes.delete(cle);
    pierre.style.opacity = "1";
    pierre.style.outline = "";
  } else {
    pierresMortes.add(cle);
    pierre.style.opacity = "0.3";
    pierre.style.outline = "2px dashed red";
  }
}

function calculerPoints() {
  const plateauFinal = copierPlateau(plateau);
  const prisFinal = { noir: prisonniers.noir, blanc: prisonniers.blanc };

  // Retirer les pierres mortes et les donner à l'adversaire
  pierresMortes.forEach((cle) => {
    const [r, c] = cle.split(",").map(Number);
    const couleur = plateauFinal[r][c];
    if (couleur) {
      prisFinal[couleur === "noir" ? "blanc" : "noir"]++;
      plateauFinal[r][c] = null;
    }
  });

  const territoires = calculerTerritoires(plateauFinal);
  const scoreNoir = territoires.noir - prisFinal.noir;
  const scoreBlanc = territoires.blanc - prisFinal.blanc + komi;
  const gagnant = scoreNoir > scoreBlanc ? "⚫ Noir" : "⚪ Blanc";

  document.getElementById("contenu-score").innerHTML = `
    <h5 class="text-center">🏆 ${gagnant} gagne !</h5>
    <ul class="list-group mt-3">
      <li class="list-group-item d-flex justify-content-between">
        <span>Noir (Territoires - Prisonniers)</span> <b>${scoreNoir.toFixed(1)}</b>
      </li>
      <li class="list-group-item d-flex justify-content-between">
        <span>Blanc (Territoires - Prisonniers + Komi)</span> <b>${scoreBlanc.toFixed(1)}</b>
      </li>
    </ul>
  `;
  new bootstrap.Modal(document.getElementById("modal-score")).show();
}

// Algorithme de Territoire (Flood fill sur les cases vides)
function calculerTerritoires(b) {
  const visites = new Set();
  let noir = 0,
    blanc = 0;

  for (let r = 0; r < taille; r++) {
    for (let c = 0; c < taille; c++) {
      const cle = `${r},${c}`;
      if (b[r][c] !== null || visites.has(cle)) continue;

      const zone = [];
      const bords = new Set();
      const pile = [[r, c]];
      visites.add(cle);

      while (pile.length > 0) {
        const [cr, cc] = pile.pop();
        zone.push([cr, cc]);
        for (const [nr, nc] of getVoisins(cr, cc)) {
          const ncle = `${nr},${nc}`;
          if (b[nr][nc] === null && !visites.has(ncle)) {
            visites.add(ncle);
            pile.push([nr, nc]);
          } else if (b[nr][nc] !== null) {
            bords.add(b[nr][nc]); // C'est un mur ! On note la couleur du mur
          }
        }
      }

      // Si le mur n'a qu'une seule couleur, c'est son territoire !
      if (bords.size === 1) {
        if ([...bords][0] === "noir") noir += zone.length;
        else blanc += zone.length;
      }
    }
  }
  return { noir, blanc };
}

// ────────────────────────────────────────────────────────────────
//  8. UTILITAIRES & ÉVÉNEMENTS
// ────────────────────────────────────────────────────────────────
function copierPlateau(b) {
  return b.map((ligne) => [...ligne]);
}

function mettreAJourInterface() {
  document.getElementById("joueur-actuel").textContent =
    joueur === "noir" ? "⚫ Noir" : "⚪ Blanc";
  document.getElementById("prisonniers-noir").textContent = prisonniers.noir;
  document.getElementById("prisonniers-blanc").textContent = prisonniers.blanc;

  document.querySelectorAll(".pierre-fantome").forEach((p) => {
    p.classList.remove("noir", "blanc");
    p.classList.add(joueur);
  });
}

function afficherMessage(texte, type) {
  const el = document.getElementById("message-jeu");
  el.textContent = texte;
  el.className = texte ? `alert alert-${type} mt-2` : "";
}

// Validation auto dans les menus
document.getElementById("handicap").addEventListener("input", function () {
  const komiSel = document.getElementById("komi");
  if (parseInt(this.value) >= 2) {
    komiSel.value = "0.5";
    komiSel.disabled = true;
  } else {
    komiSel.disabled = false;
  }
});

document.getElementById("taille-goban").addEventListener("change", function () {
  document.getElementById("handicap").max = { 9: 4, 13: 5, 19: 9 }[this.value];
});

// Initialisation au chargement de la page
document.addEventListener("DOMContentLoaded", () => {
  document.getElementById("btn-nouvelle-partie").onclick = initPartie;
  document.getElementById("btn-passer").onclick = passerTour;
  document.getElementById("btn-revoir").onclick = revoir;
  document.getElementById("btn-fin").onclick = declarerFinPartie;
});
