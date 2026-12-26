import java.io.OutputStream;
import java.security.MessageDigest;
import java.util.HashSet;
import java.util.HexFormat;
import java.util.Locale;
import java.util.jar.JarFile;

class VerifyBundleSignatures {
    public static void main(String[] args) throws Exception {
        var digest = MessageDigest.getInstance("SHA-256");
        var hashes = HexFormat.of();
        try (var bundle = new JarFile(args[0], true)) {
            var entries = bundle.entries();
            var names = new HashSet<String>();
            var payloads = 0;
            while (entries.hasMoreElements()) {
                var entry = entries.nextElement();
                if (!names.add(entry.getName())) {
                    throw new SecurityException("Duplicate bundle entry: " + entry.getName());
                }
                var name = entry.getName().toUpperCase(Locale.ROOT);
                if (entry.isDirectory() || name.equals("META-INF/MANIFEST.MF")
                        || name.matches("META-INF/[^/]+\\.(SF|RSA|DSA|EC)")) {
                    continue;
                }

                // JarFile verifies each payload when its contents are read to EOF.
                try (var input = bundle.getInputStream(entry)) {
                    input.transferTo(OutputStream.nullOutputStream());
                }
                var signers = entry.getCodeSigners();
                if (signers == null || signers.length != 1) {
                    throw new SecurityException("Expected exactly one signer for: " + entry.getName());
                }
                var certificate = signers[0].getSignerCertPath().getCertificates().get(0);
                var fingerprint = hashes.formatHex(digest.digest(certificate.getEncoded()));
                if (!fingerprint.equals(args[1])) {
                    throw new SecurityException("Unexpected signer for: " + entry.getName());
                }
                payloads++;
            }
            if (payloads == 0) {
                throw new SecurityException("Bundle contains no signed payloads");
            }
        }
    }
}
