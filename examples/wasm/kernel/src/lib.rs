// SPDX-License-Identifier: MIT
use wasm_bindgen::prelude::*;

#[wasm_bindgen]
pub fn sort_block(mut bytes: Vec<u8>) -> Result<Vec<u8>, JsError> {
    if bytes.is_empty() {
        return Err(JsError::new("Expected a nonempty block"));
    }
    let mut counts = [0usize; 256];
    for &byte in &bytes {
        counts[byte as usize] += 1;
    }
    let mut offset = 0;
    for (value, count) in counts.into_iter().enumerate() {
        bytes[offset..offset + count].fill(value as u8);
        offset += count;
    }
    Ok(bytes)
}
