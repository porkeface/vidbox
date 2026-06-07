package com.vidbox.app.ui.navigation

import androidx.compose.runtime.Composable
import androidx.navigation.NavHostController
import androidx.navigation.compose.NavHost
import androidx.navigation.compose.composable
import com.vidbox.app.ui.browse.BrowsePage
import com.vidbox.app.ui.detail.VideoDetailPage
import com.vidbox.app.ui.downloads.DownloadsPage
import com.vidbox.app.ui.favorites.FavoritesPage
import com.vidbox.app.ui.history.HistoryPage
import com.vidbox.app.ui.home.HomePage

@Composable
fun VidBoxNavHost(navController: NavHostController) {
    NavHost(navController = navController, startDestination = Screen.Home.route) {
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
    }
}
