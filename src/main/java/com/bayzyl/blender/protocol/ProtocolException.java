package com.bayzyl.blender.protocol;

/** A message that does not follow the protocol. It costs the sender that message and nothing else. */
public final class ProtocolException extends RuntimeException {
    public ProtocolException(String message) {
        super(message);
    }

    public ProtocolException(String message, Throwable cause) {
        super(message, cause);
    }
}
