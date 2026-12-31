package com.srassociates.survey

import android.os.Bundle
import androidx.activity.ComponentActivity
import androidx.activity.compose.setContent
import androidx.activity.enableEdgeToEdge
import com.srassociates.survey.navigation.AppNavHost
import com.srassociates.survey.ui.theme.SrAssociatesTheme

class MainActivity : ComponentActivity() {
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        enableEdgeToEdge()
        setContent {
            SrAssociatesTheme {
                AppNavHost()
            }
        }
    }
}
