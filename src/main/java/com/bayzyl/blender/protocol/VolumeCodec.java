package com.bayzyl.blender.protocol;

import java.io.BufferedInputStream;
import java.io.BufferedOutputStream;
import java.io.ByteArrayInputStream;
import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.io.UncheckedIOException;
import java.util.ArrayList;
import java.util.List;
import java.util.zip.Deflater;
import java.util.zip.DeflaterOutputStream;
import java.util.zip.Inflater;
import java.util.zip.InflaterInputStream;

/** Writes a volume as its states, then runs of equal cells, compressed. */
public final class VolumeCodec {
    private static final int MAX_STATES = 1 << 16;
    private static final int MAX_STATE_BYTES = 1_024;

    private VolumeCodec() {
    }

    public static byte[] encode(BlockVolume volume) {
        ByteWriter writer = new ByteWriter();
        writer.varInt(volume.sizeX());
        writer.varInt(volume.sizeY());
        writer.varInt(volume.sizeZ());
        writer.varInt(volume.palette().size());
        volume.palette().forEach(writer::text);
        writer.bytes(compressRuns(volume.cells()));
        return writer.toByteArray();
    }

    public static BlockVolume decode(byte[] data, int maximumCells) {
        ByteReader reader = new ByteReader(data);
        int sizeX = reader.varInt(1, maximumCells);
        int sizeY = reader.varInt(1, maximumCells);
        int sizeZ = reader.varInt(1, maximumCells);
        // Checked before anything is allocated: the claimed size is only a claim.
        if ((long) sizeX * sizeY > maximumCells || (long) sizeX * sizeY * sizeZ > maximumCells) {
            throw new ProtocolException("Volume is larger than " + maximumCells + " blocks.");
        }
        int states = reader.count(MAX_STATES);
        List<String> palette = new ArrayList<>(states);
        for (int i = 0; i < states; i++) {
            palette.add(reader.text(MAX_STATE_BYTES));
        }
        int[] cells = expandRuns(reader.rest(), sizeX * sizeY * sizeZ, states);
        return new BlockVolume(sizeX, sizeY, sizeZ, palette, cells);
    }

    private static byte[] compressRuns(int[] cells) {
        Deflater deflater = new Deflater(Deflater.BEST_SPEED);
        ByteArrayOutputStream buffer = new ByteArrayOutputStream();
        try (OutputStream out = new BufferedOutputStream(new DeflaterOutputStream(buffer, deflater, 8_192), 8_192)) {
            for (int start = 0; start < cells.length; ) {
                int end = start + 1;
                while (end < cells.length && cells[end] == cells[start]) {
                    end++;
                }
                writeVarInt(out, end - start);
                writeVarInt(out, cells[start]);
                start = end;
            }
        } catch (IOException ex) {
            throw new UncheckedIOException("Writing to memory failed", ex);
        } finally {
            deflater.end();
        }
        return buffer.toByteArray();
    }

    private static int[] expandRuns(byte[] compressed, int cellCount, int states) {
        int[] cells = new int[cellCount];
        Inflater inflater = new Inflater();
        try (InputStream in = new BufferedInputStream(
                new InflaterInputStream(new ByteArrayInputStream(compressed), inflater, 8_192), 8_192)) {
            int filled = 0;
            while (filled < cellCount) {
                int length = readVarInt(in);
                int state = readVarInt(in);
                if (length <= 0 || length > cellCount - filled || state < 0 || state >= states) {
                    throw new ProtocolException("Volume data is damaged.");
                }
                java.util.Arrays.fill(cells, filled, filled + length, state);
                filled += length;
            }
            if (in.read() != -1) {
                throw new ProtocolException("Volume data continues past its last block.");
            }
            return cells;
        } catch (IOException ex) {
            throw new ProtocolException("Volume data is damaged.", ex);
        } finally {
            inflater.end();
        }
    }

    private static void writeVarInt(OutputStream out, int value) throws IOException {
        int rest = value;
        while ((rest & ~0x7F) != 0) {
            out.write((rest & 0x7F) | 0x80);
            rest >>>= 7;
        }
        out.write(rest);
    }

    private static int readVarInt(InputStream in) throws IOException {
        int value = 0;
        for (int shift = 0; shift < 35; shift += 7) {
            int next = in.read();
            if (next < 0) {
                throw new ProtocolException("Volume data ended early.");
            }
            value |= (next & 0x7F) << shift;
            if ((next & 0x80) == 0) {
                return value;
            }
        }
        throw new ProtocolException("Volume data is damaged.");
    }
}
