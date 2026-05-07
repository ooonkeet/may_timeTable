import Room from '../../models/admin/Room.js';
import Activity from '../../models/admin/activity.model.js';

export const createRoom = async (req, res) => {
  try {
    const { roomNumber, stream, years, type, theoryAssignments, practicalAssignments } = req.body;
    const existingRoom = await Room.findOne({ roomNumber });
    
    if (existingRoom) {
      return res.status(400).json({ message: 'Room number already exists' });
    }
    
    const newRoom = new Room({ roomNumber, stream, years, type, theoryAssignments, practicalAssignments });
    await newRoom.save();
    const populatedRoom = await newRoom.populate('stream', 'name');

    await Activity.create({
      action: "Created",
      entity: "Room",
      details: `Room '${populatedRoom.roomNumber}' for Stream '${populatedRoom.stream.name}' was created.`,
    });

    res.status(201).json(populatedRoom);
  } catch (error) {
    res.status(400).json({ message: error.message });
  }
};

export const getRooms = async (req, res) => {
  try {
    const rooms = await Room.find().populate('stream', 'name');
    res.status(200).json(rooms);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

export const updateRoom = async (req, res) => {
  try {
    const { id } = req.params;
    const updatedRoom = await Room.findByIdAndUpdate(id, req.body, { new: true }).populate('stream', 'name');
    if (!updatedRoom) {
      return res.status(404).json({ message: "Room not found" });
    }

    await Activity.create({
      action: "Updated",
      entity: "Room",
      details: `Room '${updatedRoom.roomNumber}' for Stream '${updatedRoom.stream.name}' was updated.`,
    });

    res.status(200).json(updatedRoom);
  } catch (error) {
    res.status(400).json({ message: error.message });
  }
};

export const deleteRoom = async (req, res) => {
  try {
    const { id } = req.params;
    const roomToDelete = await Room.findById(id).populate('stream', 'name');
    if (!roomToDelete) {
      return res.status(404).json({ message: "Room not found" });
    }
    await Room.findByIdAndDelete(id);
    await Activity.create({
      action: "Deleted",
      entity: "Room",
      details: `Room '${roomToDelete.roomNumber}' from Stream '${roomToDelete.stream.name}' was deleted.`,
    });
    res.status(200).json({ message: 'Room deleted successfully' });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};