package com.bayzyl.blender.gametest.mixin;

import com.mojang.blaze3d.platform.Window;
import org.lwjgl.sdl.SDLVideo;
import org.spongepowered.asm.mixin.Mixin;
import org.spongepowered.asm.mixin.injection.At;
import org.spongepowered.asm.mixin.injection.ModifyArg;

/** Keeps the test's game window out of the way of whoever is using the computer. Pictures are taken off screen. */
@Mixin(Window.class)
abstract class HiddenWindowMixin {
    @ModifyArg(method = "createWindow", index = 3, at = @At(value = "INVOKE",
            target = "Lcom/mojang/renderpearl/api/device/GpuBackend;createWindow(Ljava/lang/String;IIJ)J"))
    private long createHidden(long flags) {
        return Boolean.getBoolean("bzlblender.showWindow") ? flags : flags | SDLVideo.SDL_WINDOW_HIDDEN;
    }
}
