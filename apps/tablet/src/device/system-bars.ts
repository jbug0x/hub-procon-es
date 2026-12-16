import * as NavigationBar from "expo-navigation-bar";

/**
 * Esconde a barra de navegação/tarefas do Android. Deslizar da borda mostra a barra por
 * um instante e ela some sozinha. O modo quiosque (etapa 9) chama de novo ao voltar.
 */
export function hideSystemBars(): void {
  NavigationBar.setVisibilityAsync("hidden").catch(() => undefined);
}
