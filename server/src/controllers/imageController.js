import { imageService, toPublicImage } from '../services/imageService.js';

export const imageController = {
  list(req, res) {
    res.json(imageService.listPublic(req.valid.query, req.user));
  },

  mine(req, res) {
    res.json(imageService.listMine(req.valid.query, req.user));
  },

  get(req, res) {
    res.json(toPublicImage(imageService.get(req.valid.params.id, req.user)));
  },

  create(req, res) {
    const image = imageService.create(req.valid.body, req.user);
    res.status(201).location(`/api/images/${image.id}`).json(image);
  },

  update(req, res) {
    res.json(imageService.update(req.valid.params.id, req.valid.body, req.user));
  },

  remove(req, res) {
    imageService.remove(req.valid.params.id, req.user);
    res.status(204).end();
  },

  like(req, res) {
    res.json(imageService.like(req.valid.params.id, req.user));
  },

  unlike(req, res) {
    res.json(imageService.unlike(req.valid.params.id, req.user));
  },

  file(kind) {
    return (req, res) => {
      const filePath = imageService.filePath(req.valid.params.id, req.user, kind);
      res.set('Cache-Control', 'private, max-age=60');
      res.type('png').sendFile(filePath);
    };
  },
};
