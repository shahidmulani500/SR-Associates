package com.srassociates.survey.feature.gis

import android.content.Context
import android.content.Intent
import android.net.Uri

data class ExternalLandService(
    val id: String,
    val title: String,
    val subtitle: String,
    val description: String,
    val url: String
)

object ExternalLandLinks {
    val services = listOf(
        ExternalLandService(
            id = "bhumi-abhilekh",
            title = "Maharashtra Bhumi Abhilekh",
            subtitle = "7/12 Land Record Services",
            description = "Access Maharashtra land-record services and search for relevant survey numbers and 7/12 extracts on the official portal.",
            url = "https://bhumiabhilekh.maharashtra.gov.in/Services/View712"
        ),
        ExternalLandService(
            id = "landreport",
            title = "LandReport",
            subtitle = "External Land Map & Record Tool",
            description = "Open LandReport in your browser to look up land-related mapping information externally.",
            url = "https://app.landreport.in/?_gl=1*1vrlvjf*_gcl_au*MTU1NDY4OTMxOC4xNzk4NzA2Nzg4LjE2ODU0OTI2NS4xNzk4NzA3MzQx*_ga*MzcyMzMyMTM4LjE3OTg3MDY3ODk.*_ga_8NKVPPMPFB*czE3OTg3MDY3ODgkbzEkZzEkdDE3OTg3MDczNDEkajYwJGwwJGgxODg5NTQ0MTA2"
        )
    )

    const val DISCLAIMER =
        "External Service Notice: These links open third-party websites outside S.R. Associates. We do not scrape, fetch, or certify government extracts inside this app."

    fun openInBrowser(context: Context, url: String) {
        val intent = Intent(Intent.ACTION_VIEW, Uri.parse(url)).apply {
            addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
        }
        context.startActivity(intent)
    }
}
