package com.vidbox.app.ui.settings

import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.ArrowBack
import androidx.compose.material.icons.filled.Delete
import androidx.compose.material3.Button
import androidx.compose.material3.DropdownMenuItem
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.ExposedDropdownMenuBox
import androidx.compose.material3.ExposedDropdownMenuDefaults
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.Scaffold
import androidx.compose.material3.Text
import androidx.compose.material3.TopAppBar
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.unit.dp
import androidx.lifecycle.viewmodel.compose.viewModel
import androidx.navigation.NavController
import com.vidbox.data.db.entity.SourceEntity
import com.vidbox.domain.model.SourceType

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun SourceEditPage(sourceId: Long?, navController: NavController) {
    val viewModel: SettingsViewModel = viewModel()
    var name by remember { mutableStateOf("") }
    var type by remember { mutableStateOf(SourceType.MAC_CMS) }
    var apiUrl by remember { mutableStateOf("") }
    var apiKey by remember { mutableStateOf("") }
    var isEnabled by remember { mutableStateOf(true) }
    var isEditing by remember { mutableStateOf(false) }
    var createdAt by remember { mutableStateOf(System.currentTimeMillis()) }

    LaunchedEffect(sourceId) {
        if (sourceId != null) {
            viewModel.getSource(sourceId)?.let { source ->
                name = source.name
                type = source.type
                apiUrl = source.apiUrl
                apiKey = source.apiKey ?: ""
                isEnabled = source.isEnabled
                createdAt = source.createdAt
                isEditing = true
            }
        }
    }

    Scaffold(
        topBar = {
            TopAppBar(
                title = { Text(if (isEditing) "编辑视频源" else "添加视频源") },
                navigationIcon = {
                    IconButton(onClick = { navController.popBackStack() }) {
                        Icon(Icons.Default.ArrowBack, contentDescription = "返回")
                    }
                },
                actions = {
                    if (isEditing) {
                        IconButton(onClick = {
                            sourceId?.let { viewModel.deleteSource(it) }
                            navController.popBackStack()
                        }) {
                            Icon(Icons.Default.Delete, contentDescription = "删除")
                        }
                    }
                }
            )
        }
    ) { padding ->
        Column(
            modifier = Modifier
                .padding(padding)
                .padding(16.dp),
            verticalArrangement = Arrangement.spacedBy(16.dp)
        ) {
            OutlinedTextField(
                value = name,
                onValueChange = { name = it },
                label = { Text("名称") },
                modifier = Modifier.fillMaxWidth()
            )

            var typeExpanded by remember { mutableStateOf(false) }
            ExposedDropdownMenuBox(
                expanded = typeExpanded,
                onExpandedChange = { typeExpanded = it }
            ) {
                OutlinedTextField(
                    value = when (type) {
                        SourceType.MAC_CMS -> "MacCMS"
                        SourceType.ALIST -> "AList"
                        SourceType.EMBY -> "Emby"
                    },
                    onValueChange = {},
                    readOnly = true,
                    label = { Text("类型") },
                    trailingIcon = { ExposedDropdownMenuDefaults.TrailingIcon(expanded = typeExpanded) },
                    modifier = Modifier
                        .menuAnchor()
                        .fillMaxWidth()
                )
                ExposedDropdownMenu(
                    expanded = typeExpanded,
                    onDismissRequest = { typeExpanded = false }
                ) {
                    SourceType.entries.forEach { sourceType ->
                        DropdownMenuItem(
                            text = { Text(sourceType.name) },
                            onClick = {
                                type = sourceType
                                typeExpanded = false
                            }
                        )
                    }
                }
            }

            OutlinedTextField(
                value = apiUrl,
                onValueChange = { apiUrl = it },
                label = { Text("API 地址") },
                modifier = Modifier.fillMaxWidth()
            )
            OutlinedTextField(
                value = apiKey,
                onValueChange = { apiKey = it },
                label = { Text("API 密钥（可选）") },
                modifier = Modifier.fillMaxWidth()
            )

            Button(
                onClick = {
                    if (isEditing && sourceId != null) {
                        viewModel.updateSource(
                            SourceEntity(
                                id = sourceId,
                                name = name,
                                type = type,
                                apiUrl = apiUrl,
                                apiKey = apiKey.ifBlank { null },
                                isEnabled = isEnabled,
                                createdAt = createdAt
                            )
                        )
                    } else {
                        viewModel.addSource(name, type, apiUrl, apiKey.ifBlank { null })
                    }
                    navController.popBackStack()
                },
                modifier = Modifier.fillMaxWidth(),
                enabled = name.isNotBlank() && apiUrl.isNotBlank() &&
                    (apiUrl.startsWith("http://") || apiUrl.startsWith("https://"))
            ) {
                Text(if (isEditing) "保存" else "添加")
            }
        }
    }
}
