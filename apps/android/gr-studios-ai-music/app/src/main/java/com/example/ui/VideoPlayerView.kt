package com.example.ui

import android.view.ViewGroup
import androidx.annotation.OptIn
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.runtime.Composable
import androidx.compose.ui.Modifier
import androidx.compose.ui.viewinterop.AndroidView
import androidx.media3.common.Player
import androidx.media3.common.util.UnstableApi
import androidx.media3.ui.AspectRatioFrameLayout
import androidx.media3.ui.PlayerView

/** Video output for the same Media3 Player used by music, queue controls and the system session. */
@OptIn(UnstableApi::class)
@Composable
fun VideoPlayerView(
  player: Player?,
  useController: Boolean = false,
  modifier: Modifier = Modifier
) {
  AndroidView(
    factory = { context ->
      PlayerView(context).apply {
        layoutParams = ViewGroup.LayoutParams(
          ViewGroup.LayoutParams.MATCH_PARENT,
          ViewGroup.LayoutParams.MATCH_PARENT
        )
        this.useController = useController
        setEnableComposeSurfaceSyncWorkaround(true)
        resizeMode = AspectRatioFrameLayout.RESIZE_MODE_FIT
        setShowBuffering(PlayerView.SHOW_BUFFERING_WHEN_PLAYING)
        this.player = player
      }
    },
    update = { view ->
      view.useController = useController
      if (view.player != player) {
        view.player = player
      }
    },
    onRelease = { view -> view.player = null },
    modifier = modifier.fillMaxSize()
  )
}
