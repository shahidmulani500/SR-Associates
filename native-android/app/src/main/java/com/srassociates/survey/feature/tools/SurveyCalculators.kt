package com.srassociates.survey.feature.tools

import kotlin.math.PI
import kotlin.math.abs
import kotlin.math.atan2
import kotlin.math.cos
import kotlin.math.hypot
import kotlin.math.sin
import kotlin.math.sqrt

data class Point2D(val x: Double, val y: Double)
data class SlopeResult(val horizontalDistance: Double, val verticalDifference: Double)
data class AreaBreakdown(
    val sqMeters: Double,
    val sqFeet: Double,
    val guntha: Double,
    val acre: Double,
    val hectare: Double
)

/**
 * Offline formula-verified surveying calculators matching the S.R. Associates web suite.
 */
object SurveyCalculators {
    private const val EARTH_RADIUS_METERS = 6_371_000.0
    private const val SQM_TO_SQFT = 10.7639104167
    private const val SQM_PER_GUNTHA = 101.17141056
    private const val SQM_PER_ACRE = 4_046.8564224
    private const val SQM_PER_HECTARE = 10_000.0

    fun slopeToHorizontalAndVertical(slopeDistance: Double, verticalAngleDeg: Double): SlopeResult {
        val rad = verticalAngleDeg * PI / 180.0
        return SlopeResult(
            horizontalDistance = slopeDistance * cos(rad),
            verticalDifference = slopeDistance * sin(rad)
        )
    }

    fun localCoordinateDistance(e1: Double, n1: Double, e2: Double, n2: Double): Double =
        hypot(e2 - e1, n2 - n1)

    fun haversineMeters(lat1: Double, lon1: Double, lat2: Double, lon2: Double): Double {
        val dLat = (lat2 - lat1) * PI / 180.0
        val dLon = (lon2 - lon1) * PI / 180.0
        val rLat1 = lat1 * PI / 180.0
        val rLat2 = lat2 * PI / 180.0
        val a = sin(dLat / 2) * sin(dLat / 2) +
            cos(rLat1) * cos(rLat2) * sin(dLon / 2) * sin(dLon / 2)
        val c = 2 * atan2(sqrt(a), sqrt(1 - a))
        return EARTH_RADIUS_METERS * c
    }

    fun wholeCircleBearingDeg(e1: Double, n1: Double, e2: Double, n2: Double): Double {
        val raw = atan2(e2 - e1, n2 - n1) * 180.0 / PI
        return (raw + 360.0) % 360.0
    }

    fun polygonAreaShoelace(vertices: List<Point2D>): AreaBreakdown {
        require(vertices.size >= 3) { "At least 3 vertices are required for polygon area." }
        var sum = 0.0
        for (i in vertices.indices) {
            val a = vertices[i]
            val b = vertices[(i + 1) % vertices.size]
            sum += a.x * b.y - b.x * a.y
        }
        val sqMeters = abs(sum) / 2.0
        return AreaBreakdown(
            sqMeters = sqMeters,
            sqFeet = sqMeters * SQM_TO_SQFT,
            guntha = sqMeters / SQM_PER_GUNTHA,
            acre = sqMeters / SQM_PER_ACRE,
            hectare = sqMeters / SQM_PER_HECTARE
        )
    }

    fun perimeter(vertices: List<Point2D>): Double {
        require(vertices.size >= 2) { "At least 2 vertices are required." }
        var total = 0.0
        for (i in vertices.indices) {
            val a = vertices[i]
            val b = vertices[(i + 1) % vertices.size]
            total += hypot(b.x - a.x, b.y - a.y)
        }
        return total
    }
}
