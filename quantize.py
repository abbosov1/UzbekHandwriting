from onnxruntime.quantization import quantize_dynamic, QuantType
from pathlib import Path

for name in ("encoder", "decoder"):
    p = Path("webapp") / (name + ".onnx")
    quantize_dynamic(
        name + ".onnx",
        str(p),
        weight_type=QuantType.QInt8,
        op_types_to_quantize=["MatMul", "Gemm", "Gather"],
    )
    print(name, p.stat().st_size, flush=True)
