import java.io.File
import org.gradle.api.DefaultTask
import org.gradle.api.GradleException
import org.gradle.api.tasks.Input
import org.gradle.api.tasks.TaskAction

open class BuildTask : DefaultTask() {
    @Input
    var rootDirRel: String? = null
    @Input
    var target: String? = null
    @Input
    var release: Boolean? = null

    @TaskAction
    fun assemble() {
        // Pre-built .so files are already in jniLibs directory
        // Skip Rust compilation since it was done via cargo tauri android build
        val target = target ?: "unknown"
        project.logger.lifecycle("Skipping Rust build for $target (pre-built .so already in jniLibs)")
    }
}
