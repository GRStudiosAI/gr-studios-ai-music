package com.example.network

import retrofit2.Response
import retrofit2.http.GET
import com.example.network.FeedResponseDto
import com.example.network.VideosResponseDto

interface GrStudiosApiService {
  @GET("api/sync/catalog")
  suspend fun getCatalog(): Response<CatalogResponseDto>

  @GET("api/sync/feed")
  suspend fun getFeed(): Response<FeedResponseDto>

  @GET("api/sync/videos")
  suspend fun getVideos(): Response<VideosResponseDto>
}
