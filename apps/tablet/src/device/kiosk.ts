import { requireOptionalNativeModule } from "expo";

/**
 * Fixação de tela (módulo nativo local em modules/kiosk). Fora do APK (testes, outro
 * sistema) o módulo não existe e tudo vira "não fixado", sem erro.
 */
interface KioskNative {
  startPinning(): boolean;
  stopPinning(): boolean;
  isPinned(): boolean;
}

const native = requireOptionalNativeModule<KioskNative>("Kiosk");

export const kiosk = {
  start: (): boolean => native?.startPinning() ?? false,
  stop: (): boolean => native?.stopPinning() ?? false,
  isPinned: (): boolean => native?.isPinned() ?? false,
};
