package com.vidbox.data.network

import com.google.gson.annotations.SerializedName

data class MacCmsTypeResponse(
    val code: Int = 0,
    val msg: String? = null,
    val list: List<MacCmsType> = emptyList()
)

data class MacCmsType(
    @SerializedName("type_id") val typeId: String,
    @SerializedName("type_name") val typeName: String
)

data class MacCmsVideoListResponse(
    val code: Int = 0,
    val msg: String? = null,
    val page: Int = 1,
    val pagecount: Int = 1,
    val limit: String? = null,
    val total: Int = 0,
    val list: List<MacCmsVideo> = emptyList()
)

data class MacCmsVideo(
    @SerializedName("vod_id") val vodId: String,
    @SerializedName("vod_name") val vodName: String,
    @SerializedName("vod_pic") val vodPic: String? = null,
    @SerializedName("vod_remarks") val vodRemarks: String? = null,
    @SerializedName("type_id") val typeId: String? = null,
    @SerializedName("type_name") val typeName: String? = null
)

data class MacCmsDetailResponse(
    val code: Int = 0,
    val msg: String? = null,
    val list: List<MacCmsVideoDetail> = emptyList()
)

data class MacCmsVideoDetail(
    @SerializedName("vod_id") val vodId: String,
    @SerializedName("vod_name") val vodName: String,
    @SerializedName("vod_pic") val vodPic: String? = null,
    @SerializedName("vod_content") val vodContent: String? = null,
    @SerializedName("vod_play_url") val vodPlayUrl: String? = null
)
