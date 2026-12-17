package br.gov.es.procon.kiosk

import android.app.ActivityManager
import android.content.Context
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition

/**
 * Fixação de tela do Android (screen pinning, ADR 0009). Sem Device Owner: ao fixar,
 * o próprio Android pede confirmação na tela. Não precisa de nenhuma permissão.
 */
class KioskModule : Module() {
  override fun definition() = ModuleDefinition {
    Name("Kiosk")

    /** Pede ao Android para fixar o app. Devolve false se não há tela ativa. */
    Function("startPinning") {
      val activity = appContext.currentActivity ?: return@Function false
      activity.runOnUiThread {
        try {
          activity.startLockTask()
        } catch (_: Exception) {
          // Android recusou (ex.: app em segundo plano). Tenta de novo na próxima volta.
        }
      }
      true
    }

    /** Libera a fixação (depois do PIN certo). */
    Function("stopPinning") {
      val activity = appContext.currentActivity ?: return@Function false
      activity.runOnUiThread {
        try {
          activity.stopLockTask()
        } catch (_: Exception) {
        }
      }
      true
    }

    Function("isPinned") {
      val context = appContext.reactContext ?: return@Function false
      val manager = context.getSystemService(Context.ACTIVITY_SERVICE) as ActivityManager
      manager.lockTaskModeState != ActivityManager.LOCK_TASK_MODE_NONE
    }
  }
}
