from pathlib import Path
from tempfile import TemporaryDirectory
from unittest import TestCase

from desktop.audit import GPU, inventory, trim_staging


class DesktopAuditTest(TestCase):
    def test_locks_use_cpu_packages_and_hashes(self):
        for system in ("mac", "linux", "windows"):
            lock = (Path(__file__).resolve().parents[1] / "desktop/locks" / (system + ".txt")).read_text()
            lines = lock.replace("\\\n", "").splitlines()
            self.assertEqual(len(lines), 70 if system == "windows" else 69)
            for line in lines:
                self.assertIn("--hash=sha256:", line)
                self.assertNotIn(line.split("==")[0], {"av", "soundfile", "imageio-ffmpeg"})
                self.assertFalse(GPU.match(line.split("==")[0]))
            for package in ("torch", "torchvision"):
                entry, = [line for line in lines if line.startswith((package+"==", package+" @"))]
                if system != "mac":
                    self.assertIn("https://download-r2.pytorch.org/whl/cpu/", entry)
                    self.assertIn("%2Bcpu", entry)

    def test_audit_catches_private_content_models_and_gpu_libraries(self):
        with TemporaryDirectory() as folder:
            root = Path(folder)
            for name in ("libavcodec.so.60", "libx265.dylib", "avformat-61.dll", "ffmpeg", "PIL/_avif.pyd",
                         "user_files", "test.safetensors", "libtorch_cuda.so", "torch/bin/protoc",
                         "torch/bin/test_interpreter_async.pt", "torch/bin/torch_shm_manager", "torch/test/KernelFunction_test", "onnxruntime/datasets/example.onnx"):
                path = root / name
                path.parent.mkdir(parents=True, exist_ok=True)
                path.touch()
            (root / "tool").write_bytes(b"\x7fELF")
            trim_staging(root)
            result = inventory(root, root)
            self.assertIn("tool", result["native"])
            self.assertNotIn("torch/test/KernelFunction_test", result["files"])
            for name in ("libavcodec.so.60", "libx265.dylib", "avformat-61.dll", "ffmpeg"):
                self.assertIn("Unexpected media binary " + name, result["issues"])
            self.assertNotIn("PIL/_avif.pyd", result["files"])
            self.assertIn("GPU library libtorch_cuda.so", result["issues"])
            self.assertIn("Private file user_files", result["issues"])
            self.assertIn("Unexpected model or data file test.safetensors", result["issues"])
            self.assertIn("torch/bin/torch_shm_manager", result["files"])
            self.assertNotIn("torch/bin/protoc", result["files"])
            self.assertNotIn("torch/bin/test_interpreter_async.pt", result["files"])
