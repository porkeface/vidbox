package com.vidbox.domain.adapter

import com.vidbox.domain.model.SourceType

object SourceAdapterFactory {
    fun create(type: SourceType): SourceAdapter = when (type) {
        SourceType.MAC_CMS -> MacCmsAdapter()
        SourceType.ALIST -> throw UnsupportedOperationException("AList adapter not yet implemented")
        SourceType.EMBY -> throw UnsupportedOperationException("Emby adapter not yet implemented")
    }
}
