import type { Texts } from './es';

export const ptBR: Texts = {
  cannotLoad: (rom) => `O emulador não conseguiu carregar a ROM: ${rom}`,
  noVulkan: 'Este PC não consegue rodar jogos de 3DS: eles precisam de uma placa de vídeo com Vulkan 1.1. Se a sua tiver, atualize o driver e tente novamente.',
};
