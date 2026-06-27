package com.vidbox.data.network

import retrofit2.http.GET
import retrofit2.http.Query
import retrofit2.http.Url

interface MacCmsApi {
    @GET
    suspend fun getTypes(@Url url: String, @Query("ac") ac: String = "list"): MacCmsTypeResponse

    @GET
    suspend fun getVideos(
        @Url url: String,
        @Query("ac") ac: String = "list",
        @Query("t") typeId: String? = null,
        @Query("pg") page: Int = 1
    ): MacCmsVideoListResponse

    @GET
    suspend fun getVideoDetail(
        @Url url: String,
        @Query("ac") ac: String = "detail",
        @Query("ids") videoId: String
    ): MacCmsDetailResponse

    @GET
    suspend fun search(
        @Url url: String,
        @Query("ac") ac: String = "list",
        @Query("wd") query: String,
        @Query("pg") page: Int = 1
    ): MacCmsVideoListResponse
}
