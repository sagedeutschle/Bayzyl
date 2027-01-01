package com.bayzyl.blender.client.render;

import com.bayzyl.blender.client.edit.Vec;
import com.bayzyl.blender.client.edit.ViewRay;
import net.minecraft.client.renderer.state.level.CameraRenderState;
import org.joml.Matrix4f;
import org.joml.Vector4f;

/** Where the player was looking from when the last frame was drawn, so the mouse can be matched to the world. */
public final class ViewState {
    /** The arrows' length as a share of the screen's height. */
    private static final double ARROW_SHARE = 0.11;

    private final Matrix4f screenToWorld = new Matrix4f();
    private Vec eye = new Vec(0, 0, 0);
    private Vec forward = new Vec(0, 0, 1);
    private double zoom = 1;

    public void capture(CameraRenderState camera) {
        new Matrix4f(camera.projectionMatrix).mul(camera.viewRotationMatrix).invert(screenToWorld);
        eye = new Vec(camera.pos.x, camera.pos.y, camera.pos.z);
        double pitch = Math.toRadians(camera.xRot);
        double yaw = Math.toRadians(camera.yRot);
        forward = new Vec(-Math.sin(yaw) * Math.cos(pitch), -Math.sin(pitch), Math.cos(yaw) * Math.cos(pitch));
        zoom = Math.abs(camera.projectionMatrix.m11());
    }

    public Vec eye() {
        return eye;
    }

    public Vec forward() {
        return forward;
    }

    /** The line from the eye through a point on a screen of the given size. */
    public ViewRay through(double x, double y, double width, double height) {
        Vector4f point = screenToWorld.transform(
                new Vector4f((float) (2 * x / width - 1), (float) (1 - 2 * y / height), 0.5f, 1));
        Vec direction = new Vec(point.x / point.w, point.y / point.w, point.z / point.w);
        return new ViewRay(eye, direction.dot(forward) < 0 ? direction.times(-1) : direction);
    }

    /** How long an arrow must be at a point to look the same size as everywhere else. */
    public double arrowSize(Vec point) {
        double distance = Math.max(1, point.minus(eye).dot(forward));
        return distance * 2 / zoom * ARROW_SHARE;
    }
}
