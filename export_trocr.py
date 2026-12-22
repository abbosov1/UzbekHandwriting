"""Export the Uzbek ViT and autoregressive TrOCR decoder separately for WebAssembly."""

from pathlib import Path
import os
import torch
from torch import nn
from transformers import VisionEncoderDecoderModel

torch.set_num_threads(3)
root = Path("data/trocr")
m = VisionEncoderDecoderModel.from_pretrained(
    root, local_files_only=True, use_safetensors=True, attn_implementation="eager"
).eval()


class Image(nn.Module):
    def __init__(self):
        super().__init__()
        self.enc = m.encoder

    def forward(self, x):
        return self.enc(pixel_values=x, return_dict=False)[0]


class Line(nn.Module):
    def __init__(self):
        super().__init__()
        self.dec = m.decoder.model.decoder
        self.proj = m.decoder.output_projection

    def forward(self, ids, h):
        d = self.dec
        x = d.layernorm_embedding(d.embed_tokens(ids) + d.embed_positions(ids))
        mask = torch.triu(
            torch.full((ids.shape[1], ids.shape[1]), -1e4, dtype=torch.float32),
            diagonal=1,
        )

        def attend(a, x, z, causal):
            def heads(t):
                return t.reshape(1, -1, 16, 64).transpose(1, 2)

            dots = (heads(a.q_proj(x)) * 0.125) @ heads(a.k_proj(z)).transpose(-1, -2)
            if causal:
                dots = dots + mask
            return a.out_proj(
                (torch.softmax(dots, dim=-1) @ heads(a.v_proj(z)))
                .transpose(1, 2)
                .reshape(1, -1, 1024)
            )

        for l in d.layers:
            x = l.self_attn_layer_norm(x + attend(l.self_attn, x, x, True))
            x = l.encoder_attn_layer_norm(x + attend(l.encoder_attn, x, h, False))
            x = l.final_layer_norm(x + l.fc2(nn.functional.gelu(l.fc1(x))))
        return self.proj(x[:, -1, :])


with torch.no_grad():
    x = torch.randn((1, 3, 384, 384))
    ids = torch.tensor([[2, 0, 377, 14]])
    enc = Image().eval()
    dec = Line().eval()
    h = enc(x)
    print(
        "diff",
        torch.max(
            torch.abs(
                m.decoder(
                    input_ids=ids, encoder_hidden_states=h, use_cache=False
                ).logits[:, -1]
                - dec(ids, h)
            )
        ).item(),
        flush=True,
    )
    torch.onnx.export(
        enc,
        (x,),
        "encoder.onnx",
        input_names=["pixels"],
        output_names=["states"],
        opset_version=17,
        dynamo=False,
    )
    print("encoder", flush=True)
    torch.onnx.export(
        dec,
        (ids, h),
        "decoder.onnx",
        input_names=["tokens", "states"],
        output_names=["logits"],
        dynamic_axes={"tokens": {1: "length"}},
        opset_version=17,
        dynamo=False,
    )
    print("decoder", flush=True)
