//! Install a station catalogue independently of a firmware update, using the verified SPI part writer.
use crate::ffw::{self, Part};
use crate::migrate::Step;
use ferrite_core::part::{self, Kind};

pub fn update(body: &[u8], build: &str) -> Result<(ffw::Ffw, Vec<Step>), String> {
    if build.is_empty() || build.len() > 16 || !build.bytes().all(|b| b.is_ascii_graphic()) {
        return Err("Read the radio's catalogue build identifier first".into());
    }
    if !ferrite_core::hf_stations::validate_body(body) {
        return Err("Not a supported HF station catalogue".into());
    }
    let n = u16::from_le_bytes([body[6], body[7]]);
    if n == 0 || n > 8192 { return Err("Invalid catalogue row count".into()); }
    let kind = Kind { magic: *b"FSTN", file: "hf-stations.bin", slot: 0x0C_8000..0x0E_0000 };
    let mut table = part::header(&kind, build, body).to_vec(); table.extend_from_slice(body);
    let parts = vec![Part { file: "spi/hf-stations.bin".into(), addr: kind.slot.start, data: table }];
    let steps = ffw::write_plan(&parts)?;
    let manifest = ffw::Manifest { format: ffw::FORMAT.into(), product: Some("dipole".into()),
        build: build.into(), version: String::new(), model: ffw::MODEL.into(), kind: "hf-stations".into(),
        layout: 3, files: Vec::new() };
    Ok((ffw::Ffw { manifest, signed: None, btf: Vec::new(), parts }, steps))
}

#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn catalogue_update_stays_in_its_region_and_checks_crc() {
        let b = include_bytes!("../../../ferrite/assets/hf-stations.bin");
        let (f, steps) = update(b, "abc1234").unwrap();
        assert!(f.btf.is_empty());
        assert_eq!(f.parts[0].addr, 0x0C8000);
        assert_eq!(&f.parts[0].data[..4], b"FSTN");
        assert_eq!(steps.last().unwrap().kind, "stamp");
        assert!(steps.iter().filter(|s| s.kind == "erase" || s.kind == "program").all(|s| s.addr >= 0x0C8000 && s.addr < 0x0E0000));
        assert!(steps.iter().any(|s| s.kind == "crc" && s.expect == Some(crate::firmware::crc32(&f.parts[0].data))));
        assert!(update(b, "").is_err()); assert!(update(&b[..32], "abc1234").is_err());
    }
}
