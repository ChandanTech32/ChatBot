import axios from "axios";

import Chat from "../models/Chat.js";
import User from "../models/User.js";
import imagekit from "../configs/Imagekit.js";
import openai from "../configs/openai.js"

// Text-based AI Chat Message Controller
export const textMessageController = async (req, res) => {
  try {
    const userId = req.user._id;
    const {chatId,prompt}=req.body

    // if (req.user.credits)
    //   if (req.user.credits < 1) {
    //     return res.json({
    //       success: false,
    //       message: "You don't have enough credits to use this feature",
    //     });
    //   }

    const chat = await Chat.findOne({ userId, _id: chatId });
    chat.messages.push({
      role: "user",
      content: prompt,
      timestamp: Date.now(),
      isImage: false,
    });

    const { choices } = await openai.chat.completions.create({
      model: "gemini-2.0-flash",
      messages: [
        // { role: "system", content: "You are a helpful assistant." },
        {
          role: "user",
          content: prompt,
        },
      ],
    });

    const reply = {
      ...choices[0].message,
      timestamp: Date.now(),
      isImage: false,
    };
    res.json({ success: true, reply });

    chat.messages.push(reply);
    await chat.save();
    await User.updateOne({ _id: userId }, { $inc: { credits: -1 } });
  } catch (error) {
    res.json({ success: false, message: error.message });
  }
};



// // Image Generation Message Controller
// export const imageMessageController = async (req, res) => {
//   try {
//     const userId = req.user._id;
//     // check Credits
//     if (req.user.credits < 1) {
//       return res.json({
//         success: false,
//         message: "You don't have enough credits to use this feature",
//       });
//     }
//     const { prompt, chatId, isPublished } = req.body;
//     // find Chat
//     const chat = await Chat.findOne({ userId, _id: chatId });

//     // push user message
//     chat.messages.push({
//       role: "user",
//       content: prompt,
//       timestamp: Date.now(),
//       isImage: false,
//     });

//     // Encode the Prompt
//     const encodedPrompt = encodeURIComponent(prompt);
//     // construct ImageKit AI generation URL
//     const generatedImageUrl = `${
//       process.env.IMAGEKIT_URL_ENDPOINT
//     }/ik-genimg-${encodedPrompt}/ChatBOt/${Date.now()}.png?tr=w-800,h-800`;

//     const aiImageResponse = await axios.get(generatedImageUrl, {
//       responseType: "arraybuffer",
    
//     })
//     // Convert to Base64
//     const base64Image = `data:image/png;base64,${Buffer.from(
//       aiImageResponse.data,
//       "binary"
//     ).toString("base64")}`;

//     // Upload to Imagekit Media Library
//     const uploadResponse = await imagekit.upload({
//       file: base64Image,
//       fileName: `${Date.now()}.png`,
//       folder: "ChatBot",
//     });

//     const reply = {
//       role: "assistant",
//       content: uploadResponse.url,
//       timestamp: Date.now(),
//       isImage: true,
//       isPublished,
//     };
//     res.json({ success: true, reply });

//     chat.messages.push(reply);
//     await chat.save();
//     await User.updateOne({ _id: userId }, { $inc: { credits: -1 } });
//   } catch (error) {
//     res.json({ success: false, message: error.message });
//   }
// };






export const imageMessageController = async (req, res) => {
  try {
    const userId = req.user._id;

    if (req.user.credits < 1) {
      return res.json({ success: false, message: "You don't have enough credits" });
    }

    const { prompt, chatId, isPublished } = req.body;

    const chat = await Chat.findOne({ userId, _id: chatId });

    // Push the user message
    chat.messages.push({
      role: "user",
      content: prompt,
      timestamp: Date.now(),
      isImage: false,
    });

    // Try upload with an extension that definitely exists, like AI Tagging, for test
    const uploadResponse = await imagekit.upload({
      file: "https://picsum.photos/800",  // ek test image URL
      fileName: `${Date.now()}.jpg`,
      folder: "ChatBot",
      extensions: [
        {
          name: "google-auto-tagging",
          minConfidence: 50,
          maxTags: 3
        }
      ]
    });

    const reply = {
      role: "assistant",
      content: uploadResponse.url,
      timestamp: Date.now(),
      isImage: true,
      isPublished,
    };

    res.json({ success: true, reply });

    chat.messages.push(reply);
    await chat.save();
    await User.updateOne({ _id: userId }, { $inc: { credits: -1 } });

  } catch (error) {
    console.error("Image Controller Error:", error);
    res.json({ success: false, message: error.message });
  }
};


