package com.vidbox.app.ui.navigation

sealed class Screen(val route: String) {
    object Home : Screen("home")
    object Browse : Screen("browse")
    object Search : Screen("search/{query}") {
        fun createRoute(query: String) = "search/$query"
    }
    object VideoDetail : Screen("video/{sourceId}/{videoId}") {
        fun createRoute(sourceId: Long, videoId: String) = "video/$sourceId/$videoId"
    }
    object Player : Screen("player?url={url}&title={title}&isLocal={isLocal}") {
        fun createRoute(url: String, title: String, isLocal: Boolean = false): String {
            val encodedUrl = java.net.URLEncoder.encode(url, "UTF-8")
            val encodedTitle = java.net.URLEncoder.encode(title, "UTF-8")
            return "player?url=$encodedUrl&title=$encodedTitle&isLocal=$isLocal"
        }
    }
    object Downloads : Screen("downloads")
    object Favorites : Screen("favorites")
    object History : Screen("history")
    object Settings : Screen("settings")
    object SourceEdit : Screen("source/edit/{sourceId?}") {
        fun createRoute(sourceId: Long? = null) =
            if (sourceId != null) "source/edit/$sourceId" else "source/edit/new"
    }
}
