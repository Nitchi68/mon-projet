// =====================================================
// CASSE-BRIQUES - Jeu mobile React Native / Expo
// =====================================================
// Comment jouer :
//   - Appuyez sur "Jouer" pour démarrer
//   - Glissez votre doigt pour déplacer le paddle
//   - Détruisez toutes les briques pour gagner !
//   - Vous avez 3 vies
// =====================================================

import React, { useState, useEffect, useRef, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  Dimensions,
  PanResponder,
  TouchableOpacity,
  StatusBar,
} from 'react-native';

// Dimensions de l'écran
const { width: SCREEN_W, height: SCREEN_H } = Dimensions.get('window');

// ==================== CONSTANTES DU JEU ====================

const PADDLE_WIDTH = 100;   // largeur du paddle
const PADDLE_HEIGHT = 14;   // hauteur du paddle
const PADDLE_Y = SCREEN_H - 120; // position verticale du paddle

const BALL_SIZE = 16;       // taille de la balle (carré)
const BALL_SPEED = 5;       // vitesse de la balle

const ROWS = 5;             // nombre de lignes de briques
const COLS = 7;             // nombre de colonnes de briques
const BRICK_MARGIN = 4;     // espace entre les briques
const BRICK_W = (SCREEN_W - 20 - (COLS - 1) * BRICK_MARGIN) / COLS; // largeur auto
const BRICK_H = 22;         // hauteur d'une brique
const BRICKS_TOP = 80;      // position du haut des briques

// Couleurs des lignes de briques (rouge → bleu)
const COLORS = ['#E74C3C', '#E67E22', '#F1C40F', '#2ECC71', '#3498DB'];

// ==================== CRÉATION DES BRIQUES ====================

function createBricks() {
  const bricks = [];
  for (let row = 0; row < ROWS; row++) {
    for (let col = 0; col < COLS; col++) {
      bricks.push({
        id: `${row}-${col}`,
        x: 10 + col * (BRICK_W + BRICK_MARGIN), // position horizontale
        y: BRICKS_TOP + row * (BRICK_H + BRICK_MARGIN), // position verticale
        alive: true,          // la brique est-elle encore là ?
        color: COLORS[row],   // couleur selon la ligne
      });
    }
  }
  return bricks;
}

// ==================== COMPOSANT PRINCIPAL ====================

export default function App() {

  // gameState stocke tout l'état du jeu (position balle, paddle, briques...)
  // On utilise useRef pour éviter des re-rendus inutiles
  const gs = useRef({
    ball: {
      x: SCREEN_W / 2 - BALL_SIZE / 2, // position X de la balle
      y: PADDLE_Y - 30,                  // position Y de la balle
      vx: BALL_SPEED * 0.7,             // vitesse horizontale
      vy: -BALL_SPEED,                  // vitesse verticale (monte au début)
    },
    paddle: SCREEN_W / 2 - PADDLE_WIDTH / 2, // position X du paddle
    bricks: createBricks(),
    score: 0,
    lives: 3,
    status: 'idle', // 'idle' = menu | 'playing' = en jeu | 'gameover' | 'won'
  });

  // forceRender sert à redessiner l'écran à chaque frame
  const [, forceRender] = useState(0);
  const rafRef = useRef(null); // référence à requestAnimationFrame

  // ---- Contrôle du paddle par toucher ----
  const panResponder = useRef(
    PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onMoveShouldSetPanResponder: () => true,
      onPanResponderMove: (evt) => {
        // On centre le paddle sous le doigt
        const touchX = evt.nativeEvent.pageX;
        gs.current.paddle = Math.max(
          0,
          Math.min(touchX - PADDLE_WIDTH / 2, SCREEN_W - PADDLE_WIDTH)
        );
      },
    })
  ).current;

  // ---- Boucle de jeu (appelée ~60 fois par seconde) ----
  const gameLoop = useCallback(() => {
    const state = gs.current;
    if (state.status !== 'playing') return;

    const { ball, bricks } = state;

    // Déplacer la balle selon sa vitesse
    ball.x += ball.vx;
    ball.y += ball.vy;

    // Rebond sur le mur gauche ou droite
    if (ball.x <= 0) {
      ball.vx = Math.abs(ball.vx); // repart vers la droite
      ball.x = 0;
    } else if (ball.x + BALL_SIZE >= SCREEN_W) {
      ball.vx = -Math.abs(ball.vx); // repart vers la gauche
      ball.x = SCREEN_W - BALL_SIZE;
    }

    // Rebond sur le plafond
    if (ball.y <= 0) {
      ball.vy = Math.abs(ball.vy); // repart vers le bas
      ball.y = 0;
    }

    // Balle tombée en dehors de l'écran (en bas)
    if (ball.y + BALL_SIZE >= SCREEN_H) {
      state.lives -= 1; // perte d'une vie

      if (state.lives <= 0) {
        // Plus de vies = Game Over
        state.status = 'gameover';
        forceRender(n => n + 1);
        return;
      }

      // Réinitialiser la position de la balle
      ball.x = SCREEN_W / 2 - BALL_SIZE / 2;
      ball.y = PADDLE_Y - 30;
      ball.vx = BALL_SPEED * (Math.random() > 0.5 ? 0.7 : -0.7);
      ball.vy = -BALL_SPEED;
    }

    // Collision balle ↔ paddle
    const paddleLeft = state.paddle;
    const paddleRight = state.paddle + PADDLE_WIDTH;
    if (
      ball.y + BALL_SIZE >= PADDLE_Y &&
      ball.y + BALL_SIZE <= PADDLE_Y + PADDLE_HEIGHT + 5 &&
      ball.x + BALL_SIZE >= paddleLeft &&
      ball.x <= paddleRight
    ) {
      ball.vy = -Math.abs(ball.vy); // la balle repart vers le haut

      // L'angle change selon où la balle touche le paddle
      // (côté gauche → part à gauche, côté droit → part à droite)
      const hitPos = (ball.x + BALL_SIZE / 2 - paddleLeft) / PADDLE_WIDTH;
      ball.vx = (hitPos - 0.5) * BALL_SPEED * 2;
    }

    // Collision balle ↔ briques
    for (const brick of bricks) {
      if (!brick.alive) continue; // brique déjà détruite, on passe

      // Vérifie si la balle touche cette brique
      if (
        ball.x < brick.x + BRICK_W &&
        ball.x + BALL_SIZE > brick.x &&
        ball.y < brick.y + BRICK_H &&
        ball.y + BALL_SIZE > brick.y
      ) {
        brick.alive = false;     // détruire la brique
        state.score += 10;       // ajouter des points
        ball.vy *= -1;           // rebond vertical
        break;                   // une seule brique détruite par frame
      }
    }

    // Victoire : toutes les briques sont détruites
    if (bricks.every(b => !b.alive)) {
      state.status = 'won';
    }

    // Redessiner l'écran et planifier la prochaine frame
    forceRender(n => n + 1);
    rafRef.current = requestAnimationFrame(gameLoop);
  }, []);

  // ---- Démarrer / Recommencer le jeu ----
  const startGame = useCallback(() => {
    // Remettre tout à zéro
    gs.current = {
      ball: {
        x: SCREEN_W / 2 - BALL_SIZE / 2,
        y: PADDLE_Y - 30,
        vx: BALL_SPEED * 0.7,
        vy: -BALL_SPEED,
      },
      paddle: SCREEN_W / 2 - PADDLE_WIDTH / 2,
      bricks: createBricks(),
      score: 0,
      lives: 3,
      status: 'playing',
    };

    // Arrêter l'ancienne boucle si elle existe
    if (rafRef.current) cancelAnimationFrame(rafRef.current);

    // Lancer la boucle de jeu
    rafRef.current = requestAnimationFrame(gameLoop);
    forceRender(n => n + 1);
  }, [gameLoop]);

  // Nettoyer la boucle quand on quitte l'app
  useEffect(() => {
    return () => {
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
    };
  }, []);

  // Raccourci vers l'état du jeu pour le rendu
  const state = gs.current;

  // ==================== RENDU VISUEL ====================
  return (
    <View style={styles.container} {...panResponder.panHandlers}>
      <StatusBar hidden />

      {/* Barre HUD : score et vies */}
      <View style={styles.hud}>
        <Text style={styles.hudText}>Score : {state.score}</Text>
        <Text style={styles.hudText}>
          {Array(state.lives).fill('♥').join(' ')}
        </Text>
      </View>

      {/* Affichage des briques */}
      {state.bricks.map(brick =>
        brick.alive ? (
          <View
            key={brick.id}
            style={[
              styles.brick,
              {
                left: brick.x,
                top: brick.y,
                width: BRICK_W,
                height: BRICK_H,
                backgroundColor: brick.color,
              },
            ]}
          />
        ) : null
      )}

      {/* La balle */}
      <View
        style={[
          styles.ball,
          { left: state.ball.x, top: state.ball.y },
        ]}
      />

      {/* Le paddle */}
      <View
        style={[
          styles.paddle,
          { left: state.paddle, top: PADDLE_Y },
        ]}
      />

      {/* Écran menu / game over / victoire */}
      {state.status !== 'playing' && (
        <View style={styles.overlay}>

          {state.status === 'idle' && (
            <>
              <Text style={styles.overlayTitle}>Casse-Briques</Text>
              <Text style={styles.overlaySubtitle}>
                Glissez votre doigt pour deplacer le paddle
              </Text>
            </>
          )}

          {state.status === 'gameover' && (
            <>
              <Text style={styles.overlayTitle}>Game Over</Text>
              <Text style={styles.overlaySubtitle}>Score final : {state.score}</Text>
            </>
          )}

          {state.status === 'won' && (
            <>
              <Text style={styles.overlayTitle}>Victoire !</Text>
              <Text style={styles.overlaySubtitle}>Score final : {state.score}</Text>
            </>
          )}

          <TouchableOpacity style={styles.button} onPress={startGame}>
            <Text style={styles.buttonText}>
              {state.status === 'idle' ? 'Jouer' : 'Rejouer'}
            </Text>
          </TouchableOpacity>

        </View>
      )}
    </View>
  );
}

// ==================== STYLES ====================

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#1a1a2e', // fond bleu nuit
  },
  hud: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingTop: 40,
    paddingBottom: 10,
  },
  hudText: {
    color: '#ffffff',
    fontSize: 18,
    fontWeight: 'bold',
  },
  brick: {
    position: 'absolute',
    borderRadius: 4,
    borderBottomWidth: 3,
    borderBottomColor: 'rgba(0,0,0,0.25)', // ombre légère
  },
  ball: {
    position: 'absolute',
    width: BALL_SIZE,
    height: BALL_SIZE,
    borderRadius: BALL_SIZE / 2, // forme ronde
    backgroundColor: '#ffffff',
  },
  paddle: {
    position: 'absolute',
    width: PADDLE_WIDTH,
    height: PADDLE_HEIGHT,
    backgroundColor: '#4ECDC4', // couleur turquoise
    borderRadius: 7,
  },
  overlay: {
    ...StyleSheet.absoluteFillObject, // couvre tout l'écran
    backgroundColor: 'rgba(0, 0, 0, 0.75)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  overlayTitle: {
    color: '#ffffff',
    fontSize: 40,
    fontWeight: 'bold',
    marginBottom: 12,
  },
  overlaySubtitle: {
    color: '#aaaaaa',
    fontSize: 16,
    marginBottom: 40,
    textAlign: 'center',
    paddingHorizontal: 30,
  },
  button: {
    backgroundColor: '#4ECDC4',
    paddingHorizontal: 50,
    paddingVertical: 15,
    borderRadius: 30,
  },
  buttonText: {
    color: '#1a1a2e',
    fontSize: 22,
    fontWeight: 'bold',
  },
});
