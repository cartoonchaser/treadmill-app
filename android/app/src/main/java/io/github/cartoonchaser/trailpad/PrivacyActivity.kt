package io.github.cartoonchaser.trailpad

import android.app.Activity
import android.os.Bundle
import android.widget.TextView

/** Health Connect opens this when you ask why Trailpad wants access. */
class PrivacyActivity : Activity() {
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        val pad = (24 * resources.displayMetrics.density).toInt()
        setContentView(TextView(this).apply {
            setPadding(pad, pad * 2, pad, pad)
            textSize = 17f
            text = "Trailpad and your health data\n\n" +
                "Trailpad saves the walks you do in the app to Health Connect: time, distance and height climbed.\n\n" +
                "It reads your daily step count to draw the steps graph. Step counts stay on this device.\n\n" +
                "You can remove access at any time in Health Connect."
        })
    }
}
