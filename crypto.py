from cryptography.fernet import Fernet
from config import Config
import os
import struct

class FileCrypto:
    CHUNK_SIZE = 1024 * 1024  # 1MB chunks

    def __init__(self):
        self.key = Config.get_encryption_key()
        self.fernet = Fernet(self.key)

    def encrypt_chunk(self, chunk):
        return self.fernet.encrypt(chunk)

    def decrypt_chunk(self, chunk):
        return self.fernet.decrypt(chunk)

    def encrypt_file(self, input_path, output_path, progress_callback=None):
        file_size = os.path.getsize(input_path)
        processed = 0
        with open(input_path, 'rb') as fin, open(output_path, 'wb') as fout:
            # Write original file size
            fout.write(struct.pack('<Q', file_size))
            while True:
                chunk = fin.read(self.CHUNK_SIZE)
                if not chunk:
                    break
                encrypted = self.encrypt_chunk(chunk)
                # Write chunk length then chunk
                fout.write(struct.pack('<I', len(encrypted)))
                fout.write(encrypted)
                processed += len(chunk)
                if progress_callback:
                    progress_callback(processed, file_size)

    def decrypt_file_stream(self, encrypted_path):
        """Generator that yields decrypted chunks"""
        with open(encrypted_path, 'rb') as f:
            # Read original file size
            raw = f.read(8)
            if not raw:
                return
            original_size = struct.unpack('<Q', raw)[0]
            remaining = original_size
            while remaining > 0:
                raw_len = f.read(4)
                if not raw_len:
                    break
                chunk_len = struct.unpack('<I', raw_len)[0]
                encrypted_chunk = f.read(chunk_len)
                if not encrypted_chunk:
                    break
                decrypted = self.decrypt_chunk(encrypted_chunk)
                if len(decrypted) > remaining:
                    decrypted = decrypted[:remaining]
                remaining -= len(decrypted)
                yield decrypted
