package com.srassociates.survey.navigation

import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.Build
import androidx.compose.material.icons.filled.Home
import androidx.compose.material.icons.filled.Map
import androidx.compose.material.icons.filled.PhotoLibrary
import androidx.compose.material.icons.filled.Settings
import androidx.compose.material3.Button
import androidx.compose.material3.Card
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.NavigationBar
import androidx.compose.material3.NavigationBarItem
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.Scaffold
import androidx.compose.material3.Text
import androidx.compose.material3.TopAppBar
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.unit.dp
import androidx.navigation.NavDestination.Companion.hierarchy
import androidx.navigation.compose.NavHost
import androidx.navigation.compose.composable
import androidx.navigation.compose.currentBackStackEntryAsState
import androidx.navigation.compose.rememberNavController
import com.srassociates.survey.feature.gis.ExternalLandLinks

enum class AppRoute(val route: String, val label: String, val icon: ImageVector) {
    Home("home", "Home", Icons.Default.Home),
    Gallery("gallery", "Gallery", Icons.Default.PhotoLibrary),
    Gis("gis", "GIS", Icons.Default.Map),
    Tools("tools", "Tools", Icons.Default.Build),
    Settings("settings", "Settings", Icons.Default.Settings),
}

object ExtraRoutes {
    const val PROJECTS = "projects"
    const val SERVICES = "services"
    const val TEAM = "team"
    const val CONTACT = "contact"
    const val INSTRUMENT_LAB = "instrument_lab"
    const val SURVEY_AI = "survey_ai"
    const val QUOTATION = "quotation"
    const val NOTIFICATIONS = "notifications"
    const val ADMIN = "admin"
    const val AUTH = "auth"
    const val PRIVACY = "privacy"
}

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun AppNavHost() {
    val navController = rememberNavController()
    val backStackEntry by navController.currentBackStackEntryAsState()
    val currentDestination = backStackEntry?.destination
    val context = LocalContext.current

    Scaffold(
        topBar = {
            TopAppBar(
                title = { Text("S.R. Associates") }
            )
        },
        bottomBar = {
            NavigationBar {
                AppRoute.entries.forEach { dest ->
                    val selected = currentDestination?.hierarchy?.any { it.route == dest.route } == true
                    NavigationBarItem(
                        selected = selected,
                        onClick = {
                            navController.navigate(dest.route) {
                                popUpTo(AppRoute.Home.route) { saveState = true }
                                launchSingleTop = true
                                restoreState = true
                            }
                        },
                        icon = { Icon(dest.icon, contentDescription = dest.label) },
                        label = { Text(dest.label) }
                    )
                }
            }
        }
    ) { padding ->
        NavHost(
            navController = navController,
            startDestination = AppRoute.Home.route,
            modifier = Modifier
                .fillMaxSize()
                .padding(padding)
        ) {
            composable(AppRoute.Home.route) {
                SectionCardScreen(
                    title = "Precision Land Surveying",
                    subtitle = "Ganesh Peth, Pune, Maharashtra, 411002",
                    detail = "Native Android shell connected to S.R. Associates backend APIs, Firebase Auth/Firestore/Storage, and offline surveying calculators."
                ) {
                    OutlinedButton(onClick = { navController.navigate(ExtraRoutes.INSTRUMENT_LAB) }) {
                        Text("Open Instrument Lab (SOKKIA / Leica / Trimble)")
                    }
                    OutlinedButton(onClick = { navController.navigate(ExtraRoutes.QUOTATION) }) {
                        Text("Request a Quotation")
                    }
                }
            }

            composable(AppRoute.Gallery.route) {
                SectionCardScreen(
                    title = "Field Work Gallery",
                    subtitle = "Uncropped editorial imagery",
                    detail = "Bind Retrofit GET /api/cms/public or Firestore gallery_media collection with Coil image caching."
                )
            }

            composable(AppRoute.Gis.route) {
                Column(
                    modifier = Modifier
                        .fillMaxSize()
                        .padding(16.dp),
                    verticalArrangement = Arrangement.spacedBy(12.dp)
                ) {
                    Text("GIS Map Explorer", style = MaterialTheme.typography.headlineSmall)
                    ExternalLandLinks.services.forEach { service ->
                        Card(modifier = Modifier.fillMaxWidth()) {
                            Column(modifier = Modifier.padding(16.dp)) {
                                Text(service.title, style = MaterialTheme.typography.titleMedium)
                                Text(service.subtitle, style = MaterialTheme.typography.labelMedium)
                                Spacer(modifier = Modifier.height(6.dp))
                                Text(service.description, style = MaterialTheme.typography.bodyMedium)
                                Spacer(modifier = Modifier.height(10.dp))
                                Button(onClick = { ExternalLandLinks.openInBrowser(context, service.url) }) {
                                    Text("Open Official Website")
                                }
                            }
                        }
                    }
                    Text(ExternalLandLinks.DISCLAIMER, style = MaterialTheme.typography.bodySmall)
                }
            }

            composable(AppRoute.Tools.route) {
                SectionCardScreen(
                    title = "Surveying Calculators (Offline)",
                    subtitle = "Distance & Coordinate • Land Measurement • Levelling",
                    detail = "Backed by SurveyCalculators.kt (Shoelace area, Haversine WGS84, slope-to-HD/VD, whole-circle bearing, perimeter)."
                )
            }

            composable(AppRoute.Settings.route) {
                SectionCardScreen(
                    title = "Settings & Appearance",
                    subtitle = "Theme Accent & Icon Colours",
                    detail = "Persist user light/dark theme, accent hex, icon tint hex, language, and area unit in Jetpack DataStore."
                )
            }

            composable(ExtraRoutes.INSTRUMENT_LAB) {
                SectionCardScreen(
                    title = "3D Field Equipment Lab",
                    subtitle = "Mutual Exclusion Viewer",
                    detail = "Only one active instrument (SOKKIA / Leica / Trimble) may load a SceneView/Filament renderer at a time; dispose fully before switching."
                )
            }

            composable(ExtraRoutes.QUOTATION) {
                SectionCardScreen(
                    title = "Request a Survey Quotation",
                    subtitle = "Ganesh Peth, Pune, Maharashtra, 411002",
                    detail = "POST form submissions to /api/quotations with Firebase ID token when signed in."
                )
            }
        }
    }
}

@Composable
private fun SectionCardScreen(
    title: String,
    subtitle: String,
    detail: String,
    actions: @Composable () -> Unit = {}
) {
    Column(
        modifier = Modifier
            .fillMaxSize()
            .padding(16.dp),
        verticalArrangement = Arrangement.spacedBy(12.dp)
    ) {
        Text(title, style = MaterialTheme.typography.headlineSmall)
        Text(subtitle, style = MaterialTheme.typography.labelLarge)
        Card(modifier = Modifier.fillMaxWidth()) {
            Column(
                modifier = Modifier.padding(16.dp),
                verticalArrangement = Arrangement.spacedBy(8.dp)
            ) {
                Text(detail, style = MaterialTheme.typography.bodyMedium)
                actions()
            }
        }
    }
}
