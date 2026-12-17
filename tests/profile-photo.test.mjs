import test from 'node:test';
import assert from 'node:assert/strict';
import {validateProfilePhoto} from '../lib/profile-photo.mjs';
const png='iVBORw0KGgoAAAANSUhEUgAAACAAAAAgCAIAAAD8GO2jAAAALUlEQVR4nGM0yjvBQEvARFPTRy0YtWDUglELRi0YtWDUglELRi0YtWDUAioCAJrIAajCdRmyAAAAAElFTkSuQmCC';
const webp='UklGRkYAAABXRUJQVlA4IDoAAABQAwCdASogACAAPm0ylkekIyIhKAgAgA2JZQB2APwAAI1/sAD+6zb///OJY6nd3Z///CrcMQydAAAA';
const jpeg='/9j/4AAQSkZJRgABAQAAAQABAAD/2wBDAAgGBgcGBQgHBwcJCQgKDBQNDAsLDBkSEw8UHRofHh0aHBwgJC4nICIsIxwcKDcpLDAxNDQ0Hyc5PTgyPC4zNDL/2wBDAQkJCQwLDBgNDRgyIRwhMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjL/wAARCAAgACADASIAAhEBAxEB/8QAHwAAAQUBAQEBAQEAAAAAAAAAAAECAwQFBgcICQoL/8QAtRAAAgEDAwIEAwUFBAQAAAF9AQIDAAQRBRIhMUEGE1FhByJxFDKBkaEII0KxwRVS0fAkM2JyggkKFhcYGRolJicoKSo0NTY3ODk6Q0RFRkdISUpTVFVWV1hZWmNkZWZnaGlqc3R1dnd4eXqDhIWGh4iJipKTlJWWl5iZmqKjpKWmp6ipqrKztLW2t7i5usLDxMXGx8jJytLT1NXW19jZ2uHi4+Tl5ufo6erx8vP09fb3+Pn6/8QAHwEAAwEBAQEBAQEBAQAAAAAAAAECAwQFBgcICQoL/8QAtREAAgECBAQDBAcFBAQAAQJ3AAECAxEEBSExBhJBUQdhcRMiMoEIFEKRobHBCSMzUvAVYnLRChYkNOEl8RcYGRomJygpKjU2Nzg5OkNERUZHSElKU1RVVldYWVpjZGVmZ2hpanN0dXZ3eHl6goOEhYaHiImKkpOUlZaXmJmaoqOkpaanqKmqsrO0tba3uLm6wsPExcbHyMnK0tPU1dbX2Nna4uPk5ebn6Onq8vP09fb3+Pn6/9oADAMBAAIRAxEAPwDFooor7E+eCiiigAooooAKKKKAP//Z';
const url=(mime,data)=>'data:image/'+mime+';base64,'+data;
test('profile photos accept only small validated raster images',()=>{
 assert.equal(validateProfilePhoto(url('png',png)),true);
 assert.equal(validateProfilePhoto(url('webp',webp)),true);
 assert.equal(validateProfilePhoto(url('jpeg',jpeg)),true);
 assert.equal(validateProfilePhoto(url('jpeg',png)),false);
 assert.equal(validateProfilePhoto(url('svg+xml',Buffer.from('<svg onload=alert(1)>').toString('base64'))),false);
 assert.equal(validateProfilePhoto('https://example.com/avatar.png'),false);
 assert.equal(validateProfilePhoto(url('png','A'.repeat(120000))),false);
 assert.equal(validateProfilePhoto(url('png',png.slice(0,-4))),false);
 const tooWide=Buffer.from(png,'base64');tooWide.writeUInt32BE(257,16);
 assert.equal(validateProfilePhoto(url('png',tooWide.toString('base64'))),false);
});
