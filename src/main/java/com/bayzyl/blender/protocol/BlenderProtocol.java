package com.bayzyl.blender.protocol;

/** Names, numbers and limits both ends of the link agree on. */
public final class BlenderProtocol {
    /** Raised whenever a message changes shape. Ends with different numbers refuse each other. */
    public static final int VERSION = 1;

    public static final String NAMESPACE = "bayzyl";
    public static final String PATH = "blender";
    public static final String CHANNEL = NAMESPACE + ":" + PATH;

    /** Servers and proxies reject larger plugin messages from a client. */
    public static final int MAX_FRAME_BYTES = 30_000;
    /** The mod only ever sends instructions, so anything longer is a mistake or an attack. */
    public static final int MAX_CLIENT_MESSAGE_BYTES = 4_096;
    public static final int MAX_SERVER_MESSAGE_BYTES = 6 * 1024 * 1024;

    public static final long MAX_EDIT_BLOCKS = 10_000_000L;
    public static final long CONFIRM_ABOVE_BLOCKS = 200_000L;
    public static final int MAX_COPIES = 64;

    /** Larger clipboards are shown as an outline instead of being sent block by block. */
    public static final int MAX_VOLUME_CELLS = 2_000_000;
    public static final int MAX_VOLUME_BYTES = 4 * 1024 * 1024;

    private BlenderProtocol() {
    }
}
