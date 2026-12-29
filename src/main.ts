import './base.css';
import './style.css';
import { PulseVectorGame } from './game';

function bootstrap(): void {
  const game = new PulseVectorGame();
  window.addEventListener('beforeunload', () => game.dispose());
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', bootstrap, { once: true });
} else {
  bootstrap();
}
