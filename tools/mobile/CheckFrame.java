import java.awt.image.BufferedImage;
import javax.imageio.ImageIO;

// The platform screenshot must contain a textured district in the centre,
// not just the branded launch gradient, a dark WebView, or status bars.
// Only aggregate counts leave the disposable test machine.
public final class CheckFrame {
    public static void main(String[] args) throws Exception {
        ImageIO.setUseCache(false);
        BufferedImage image = ImageIO.read(System.in);
        if (image == null) throw new IllegalArgumentException("Unreadable screenshot");
        int width = image.getWidth(), height = image.getHeight();
        if (width < 280 || height < 480) throw new IllegalArgumentException("Wrong dimensions");
        boolean[] palette = new boolean[32768];
        int shades = 0, edges = 0, dark = 0;
        int[] columns = new int[4];
        for (int y=0; y<48; y++) {
            int previous = 0;
            for (int x=0; x<96; x++) {
                int pixel = image.getRGB(width * (x + 8) / 112, height * (y + 48) / 180);
                int r = (pixel >>> 16) & 255, g = (pixel >>> 8) & 255, b = pixel & 255;
                int colour = ((r >>> 3) << 10) | ((g >>> 3) << 5) | (b >>> 3);
                if (!palette[colour]) { shades++; palette[colour] = true; }
                int value = (r + 2 * g + b) / 4;
                if (value < 116) dark++;
                if (x > 0 && Math.abs(value - previous) > 12) {
                    edges++;
                    columns[x / 24]++;
                }
                previous = value;
            }
        }
        int occupied = 0;
        for (int score : columns) if (score >= 16) occupied++;
        boolean visible = shades >= 180 && edges >= 500 && occupied >= 3 && dark >= 2048;
        System.out.println("{\"width\":" + width + ",\"height\":" + height
            + ",\"shades\":" + shades + ",\"edges\":" + edges + ",\"columns\":" + occupied
            + ",\"dark\":" + dark + ",\"visible\":" + visible + "}");
    }
}
