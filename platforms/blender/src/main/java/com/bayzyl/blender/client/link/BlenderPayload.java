package com.bayzyl.blender.client.link;

import com.bayzyl.blender.protocol.BlenderProtocol;
import net.minecraft.network.RegistryFriendlyByteBuf;
import net.minecraft.network.codec.StreamCodec;
import net.minecraft.network.protocol.common.custom.CustomPacketPayload;
import net.minecraft.resources.Identifier;

/** One frame on the plugin channel. The bytes are Bayzyl's own format, so the game only carries them. */
public record BlenderPayload(byte[] frame) implements CustomPacketPayload {
    public static final Type<BlenderPayload> TYPE =
            new Type<>(Identifier.fromNamespaceAndPath(BlenderProtocol.NAMESPACE, BlenderProtocol.PATH));
    public static final StreamCodec<RegistryFriendlyByteBuf, BlenderPayload> CODEC = StreamCodec.of(
            (buffer, payload) -> buffer.writeBytes(payload.frame()),
            buffer -> {
                byte[] frame = new byte[buffer.readableBytes()];
                buffer.readBytes(frame);
                return new BlenderPayload(frame);
            });

    @Override
    public Type<? extends CustomPacketPayload> type() {
        return TYPE;
    }
}
