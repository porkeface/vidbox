package com.vidbox.app.ui.navigation

import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.padding
import androidx.compose.runtime.Composable
import androidx.compose.ui.Modifier
import androidx.navigation.NavHostController
import androidx.navigation.NavType
import androidx.navigation.compose.NavHost
import androidx.navigation.compose.composable
import androidx.navigation.navArgument
import com.vidbox.app.ui.browse.BrowsePage
import com.vidbox.app.ui.detail.VideoDetailPage
import com.vidbox.app.ui.downloads.DownloadsPage
import com.vidbox.app.ui.favorites.FavoritesPage
import com.vidbox.app.ui.history.HistoryPage
import com.vidbox.app.ui.home.HomePage
import com.vidbox.app.ui.player.PlayerPage
import com.vidbox.app.ui.settings.SettingsPage
import com.vidbox.app.ui.settings.SourceEditPage

@Composable
fun VidBoxNavHost(navController: NavHostController, padding: PaddingValues = PaddingValues()) {
    NavHost(
        navController = navController,
        startDestination = Screen.Home.route,
        modifier = Modifier.padding(padding)
    ) {
        composable(Screen.Home.route) { HomePage(navController) }
        composable(Screen.Browse.route) { BrowsePage(navController) }
        composable(Screen.Downloads.route) { DownloadsPage(navController) }
        composable(Screen.Favorites.route) { FavoritesPage(navController) }
        composable(Screen.History.route) { HistoryPage(navController) }
        composable(Screen.VideoDetail.route) { backStackEntry ->
            val sourceId = backStackEntry.arguments?.getString("sourceId")?.toLongOrNull()
                ?: return@composable
            val videoId = backStackEntry.arguments?.getString("videoId")
                ?: return@composable
            VideoDetailPage(sourceId = sourceId, videoId = videoId, navController = navController)
        }
        composable(
            Screen.Player.route,
            arguments = listOf(
                navArgument("url") { type = NavType.StringType },
                navArgument("title") { type = NavType.StringType; defaultValue = "" },
                navArgument("isLocal") { type = NavType.BoolType; defaultValue = false }
            )
        ) { backStackEntry ->
            val url = java.net.URLDecoder.decode(
                backStackEntry.arguments?.getString("url") ?: "", "UTF-8"
            )
            val title = java.net.URLDecoder.decode(
                backStackEntry.arguments?.getString("title") ?: "", "UTF-8"
            )
            val isLocal = backStackEntry.arguments?.getBoolean("isLocal") ?: false
            PlayerPage(
                url = url,
                title = title,
                isLocal = isLocal,
                onBack = { navController.popBackStack() }
            )
        }
        composable(Screen.Settings.route) {
            SettingsPage(navController = navController)
        }
        composable(
            "source/edit?sourceId={sourceId}",
            arguments = listOf(
                navArgument("sourceId") {
                    type = NavType.StringType
                    nullable = true
                    defaultValue = null
                }
            )
        ) { backStackEntry ->
            val sourceId = backStackEntry.arguments?.getString("sourceId")?.toLongOrNull()
            SourceEditPage(sourceId = sourceId, navController = navController)
        }
    }
}
