package com.example
import org.junit.Assert.*
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner
import org.robolectric.RuntimeEnvironment
import org.robolectric.annotation.Config
@RunWith(RobolectricTestRunner::class)
@Config(sdk=[36])
class PublishedPoliciesTest {
 @Test fun bundledPoliciesArePublishedBusinessInformation(){val context=RuntimeEnvironment.getApplication();for(id in listOf(R.raw.terms_of_service,R.raw.privacy_policy,R.raw.refund_policy)){val text=context.resources.openRawResource(id).bufferedReader().use{it.readText()};assertTrue(text.contains("grstudiosai@grstudios.shop"));assertTrue(text.contains("Effective November 3, 2026"));assertFalse(text.contains("DRAFT FOR OWNER"));assertFalse(text.contains("OWNER REVIEW REQUIRED"));assertFalse(text.contains("support@grstudios.shop"));assertFalse(text.contains("$5.99"))}}
 @Test fun refundAndPrivacyResourcesPointToTheWorkingMusicRequestPages(){val context=RuntimeEnvironment.getApplication();val refund=context.resources.openRawResource(R.raw.refund_policy).bufferedReader().use{it.readText()};val privacy=context.resources.openRawResource(R.raw.privacy_policy).bufferedReader().use{it.readText()};assertTrue(refund.contains("https://legal.grstudios.shop/music/refund-request"));assertTrue(refund.contains("Videos cannot be downloaded"));assertTrue(privacy.contains("90-day hold"));assertTrue(privacy.contains("legal hold"))}
}
