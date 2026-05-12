import { S3Storage } from "coze-coding-dev-sdk";
import fs from "fs";

const storage = new S3Storage({
  endpointUrl: process.env.COZE_BUCKET_ENDPOINT_URL,
  accessKey: "",
  secretKey: "",
  bucketName: process.env.COZE_BUCKET_NAME,
  region: "cn-beijing",
});

async function uploadAndGetUrls() {
  const images = [
    { path: "/tmp/pet_lv1.png", name: "pet_level1.png" },
    { path: "/tmp/pet_lv2.png", name: "pet_level2.png" },
    { path: "/tmp/pet_lv3.png", name: "pet_level3.png" },
  ];

  for (const img of images) {
    const fileBuffer = fs.readFileSync(img.path);
    const key = await storage.uploadFile({
      fileContent: fileBuffer,
      fileName: `pet-evolution/${img.name}`,
      contentType: "image/png",
    });
    const url = await storage.generatePresignedUrl({
      key,
      expireTime: 2592000, // 30天
    });
    console.log(`${img.name}:`);
    console.log(url);
    console.log("---");
  }
}

uploadAndGetUrls().catch(console.error);
